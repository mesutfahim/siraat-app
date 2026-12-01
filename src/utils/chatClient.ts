import {buildKnowledgeBasePrompt} from '../data/seeratKb';
import type {Article, ChatMessage} from '../types';

export async function streamServerChat(
  question: string,
  history: ChatMessage[],
  articles: Article[],
  onChunk: (piece: string) => void,
  signal: AbortSignal
): Promise<boolean> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      question,
      history: history.slice(-8).map((h) => ({u: h.u, t: h.t})),
      systemInstruction: buildKnowledgeBasePrompt(articles),
    }),
    signal,
  });

  if (!response.ok || !response.body) {
    throw new Error(`API ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let gotAny = false;

  while (true) {
    if (signal.aborted) break;
    const {value, done} = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, {stream: true});
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload) as {text?: string; error?: string};
        if (parsed.error) {
          throw new Error(parsed.error);
        }
        if (parsed.text) {
          gotAny = true;
          onChunk(parsed.text);
        }
      } catch (err) {
        if (err instanceof Error && err.message !== 'Unexpected end of JSON input') {
          throw err;
        }
      }
    }
  }

  if (!gotAny && !signal.aborted) {
    throw new Error('Empty stream');
  }
  return true;
}

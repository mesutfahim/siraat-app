import 'dotenv/config';
import express from 'express';
import type {Request, Response} from 'express';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';
import mammoth from 'mammoth';
import {createAndroidProjectZip} from './androidProjectZip.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface ChatHistoryItem {
  u: number;
  t: string;
}

interface ChatRequestBody {
  question?: string;
  history?: ChatHistoryItem[];
  systemInstruction?: string;
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '4mb'}));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      aiConfigured: !!getGeminiClient(),
    });
  });

  app.get('/api/download-android-project', (req: Request, res: Response) => {
    const rawUrl =
      typeof req.query.appUrl === 'string' && req.query.appUrl.trim()
        ? req.query.appUrl.trim()
        : process.env.APP_URL || `${req.protocol}://${req.get('host') || 'localhost:3000'}`;

    try {
      const zipBuffer = createAndroidProjectZip(__dirname, rawUrl);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="seerat-android-apk-project.zip"'
      );
      res.setHeader('Content-Length', String(zipBuffer.length));
      res.send(zipBuffer);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'ZIP তৈরি করা যায়নি।';
      console.error('[API /api/download-android-project] Error:', message);
      res.status(500).json({error: message});
    }
  });

  app.post('/api/parse-docx', express.raw({type: '*/*', limit: '10mb'}), async (req: Request, res: Response) => {
    try {
      const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');
      if (!buf.length) {
        res.status(400).json({error: 'ফাইল ফাঁকা।'});
        return;
      }
      const result = await mammoth.extractRawText({buffer: buf});
      res.json({text: result.value || ''});
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'ওয়ার্ড ফাইল পড়া যায়নি।';
      res.status(400).json({error: message});
    }
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const body = (req.body || {}) as ChatRequestBody;
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const systemInstruction =
      typeof body.systemInstruction === 'string' ? body.systemInstruction.trim() : '';
    const history = Array.isArray(body.history) ? body.history.slice(-8) : [];

    if (!question) {
      res.status(400).json({error: 'প্রশ্ন ফাঁকা রাখা যাবে না।'});
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'AI সেবা বর্তমানে অনুপলব্ধ। অফলাইন সার্চ ব্যবহার করা হচ্ছে।',
        code: 'NO_API_KEY',
      });
      return;
    }

    const contents = [
      ...history
        .filter((h) => h && typeof h.t === 'string' && h.t.trim().length > 0)
        .map((h) => ({
          role: h.u ? 'user' : 'model',
          parts: [{text: h.t}],
        })),
      {
        role: 'user',
        parts: [{text: question}],
      },
    ];

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let closed = false;
    req.on('close', () => {
      closed = true;
    });

    try {
      const stream = await ai.models.generateContentStream({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
        },
      });

      for await (const chunk of stream) {
        if (closed) break;
        const text = chunk.text;
        if (text) {
          res.write(`data: ${JSON.stringify({text})}\n\n`);
        }
      }

      if (!closed) {
        res.write('data: [DONE]\n\n');
        res.end();
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'AI উত্তর তৈরিতে সমস্যা হয়েছে।';
      console.error('[API /api/chat] Error:', message);
      if (!closed) {
        res.write(`data: ${JSON.stringify({error: message})}\n\n`);
        res.end();
      }
    }
  });

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

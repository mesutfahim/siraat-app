export interface Article {
  id: string;
  dbId?: number | string;
  t: string;
  x: string;
  src: string;
}

export interface ChatMessage {
  u: 0 | 1;
  t: string;
  suggestions?: string[];
  mode?: 'ai' | 'offline';
}

export interface ChatSession {
  id: number;
  t: string;
  m: ChatMessage[];
}

export interface AppConfig {
  dbUrl: string;
  dbKey: string;
  pwHash: string;
}

export type NavTab = 'chat' | 'history' | 'settings';

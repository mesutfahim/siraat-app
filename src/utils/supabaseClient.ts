import {EMBEDDED_ARTICLES} from '../data/seeratKb';
import type {AppConfig, Article} from '../types';
import {toBengaliDigits} from './helpers';

export function isDbConfigured(cfg: AppConfig): boolean {
  return Boolean(cfg.dbUrl.trim() && cfg.dbKey.trim());
}

function buildHeaders(cfg: AppConfig, extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: cfg.dbKey.trim(),
    'content-type': 'application/json',
  };
  if (/^eyJ/.test(cfg.dbKey.trim())) {
    headers.Authorization = `Bearer ${cfg.dbKey.trim()}`;
  }
  return {...headers, ...(extra || {})};
}

function buildUrl(cfg: AppConfig, query = ''): string {
  const base = cfg.dbUrl.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
  return `${base}/rest/v1/articles${query}`;
}

export async function dbList(cfg: AppConfig): Promise<Article[]> {
  const r = await fetch(buildUrl(cfg, '?select=id,title,body&order=id.asc'), {
    headers: buildHeaders(cfg),
  });
  if (!r.ok) throw new Error(`DB ${r.status}`);
  const rows = (await r.json()) as Array<{id: number | string; title?: string; body?: string}>;
  return rows.map((a) => ({
    dbId: a.id,
    id: `db-${a.id}`,
    t: a.title || '',
    x: a.body || '',
    src: 'db',
  }));
}

export async function dbAdd(cfg: AppConfig, title: string, body: string): Promise<Article> {
  const r = await fetch(buildUrl(cfg), {
    method: 'POST',
    headers: buildHeaders(cfg, {Prefer: 'return=representation'}),
    body: JSON.stringify({title, body}),
  });
  if (!r.ok) throw new Error('DB add failed');
  const rows = (await r.json()) as Array<{id: number | string; title?: string; body?: string}>;
  const a = rows[0];
  return {
    dbId: a.id,
    id: `db-${a.id}`,
    t: a.title || title,
    x: a.body || body,
    src: 'db',
  };
}

export async function dbUpdate(
  cfg: AppConfig,
  dbId: number | string,
  title: string,
  body: string
): Promise<Article> {
  const r = await fetch(buildUrl(cfg, `?id=eq.${encodeURIComponent(String(dbId))}`), {
    method: 'PATCH',
    headers: buildHeaders(cfg, {Prefer: 'return=representation'}),
    body: JSON.stringify({title, body}),
  });
  if (!r.ok) throw new Error('DB update failed');
  return {
    dbId,
    id: `db-${dbId}`,
    t: title,
    x: body,
    src: 'db',
  };
}

export async function dbDelete(cfg: AppConfig, dbId: number | string): Promise<void> {
  const r = await fetch(buildUrl(cfg, `?id=eq.${encodeURIComponent(String(dbId))}`), {
    method: 'DELETE',
    headers: buildHeaders(cfg),
  });
  if (!r.ok) throw new Error('DB delete failed');
}

export async function syncArticlesWithDb(
  cfg: AppConfig,
  currentArticles: Article[]
): Promise<{articles: Article[]; statusMessage: string}> {
  if (!isDbConfigured(cfg)) {
    return {
      articles: currentArticles,
      statusMessage: `ডাটাবেজ সংযুক্ত নয়। এখন বিল্ট-ইন মোডে চলছে (${toBengaliDigits(currentArticles.length)}টি লেখা)।`,
    };
  }

  try {
    const remote = await dbList(cfg);
    if (!remote.length) {
      return {
        articles: currentArticles,
        statusMessage: `Supabase সংযুক্ত আছে (ডাটাবেজ এখন ফাঁকা, তাই মূল ${toBengaliDigits(currentArticles.length)}টি লেখা ব্যবহৃত হচ্ছে)।`,
      };
    }

    const normTitle = (s: string) => s.replace(/[?!❓❗\s]+/g, '').trim();
    const remoteMap = new Map<string, Article>(remote.map((a) => [normTitle(a.t), a]));
    const merged: Article[] = [];

    EMBEDDED_ARTICLES.forEach((base) => {
      const key = normTitle(base.t);
      const found = remoteMap.get(key);
      if (found) {
        merged.push(found);
        remoteMap.delete(key);
      } else {
        merged.push({...base});
      }
    });
    remoteMap.forEach((a) => merged.push(a));

    return {
      articles: merged,
      statusMessage: `Supabase ডাটাবেজ সংযুক্ত আছে (ডাটাবেজে ${toBengaliDigits(remote.length)}টি, মোট ${toBengaliDigits(merged.length)}টি লেখা)।`,
    };
  } catch {
    return {
      articles: currentArticles,
      statusMessage: `ডাটাবেজের সাথে সংযোগ হয়নি। সর্বশেষ সংরক্ষিত ${toBengaliDigits(currentArticles.length)}টি লেখা ব্যবহৃত হচ্ছে।`,
    };
  }
}

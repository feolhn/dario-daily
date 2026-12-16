/// <reference types="vite/client" />
import type { CommentEmoji, CommentItem, DarioMood, UserIdentity } from '../types';

const IDENTITY_KEY = 'dario_daily_identity_v2';
const COMMENTS_KEY = 'dario_daily_comments_v2';
const QUOTE_REACTIONS_KEY = 'dario_daily_quote_reactions_v1';

const FAN_PREFIXES = [
  '野生',
  '深夜读论文的',
  '第 402 号',
  '正在对齐的',
  '虔诚的',
  '摸鱼的',
  '数据中心里的',
  '等待新模型的',
];

const FAN_NOUNS = [
  'Scaling 信徒',
  'Constitutional AI',
  '达学研究员',
  '安全护栏工',
  '天才之国居民',
  'Claude 饲养员',
  '燕麦色爱好者',
  'AGI 观察员',
];

// Plain Vite is a local preview. Deployed builds always use the API.
const local = import.meta.env.DEV;
const memory = new Map<string, string>();
function read(key: string) {
  if (memory.has(key)) return memory.get(key);
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string) {
  try { localStorage.setItem(key, value); memory.delete(key); }
  catch { memory.set(key, value); }
}

async function api(path: string, body?: object) {
  const res = await fetch('/api/' + path, body && {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.headers.get('content-type')?.includes('application/json')) throw new Error();
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '请求失败，请重试');
  return data;
}

function randomFanName(): string {
  const p = FAN_PREFIXES[Math.floor(Math.random() * FAN_PREFIXES.length)];
  const n = FAN_NOUNS[Math.floor(Math.random() * FAN_NOUNS.length)];
  return `${p}${n}`;
}

export function getOrCreateIdentity(): UserIdentity {
  try {
    const raw = read(IDENTITY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UserIdentity;
      if (/^[a-f0-9]{32}$/.test(parsed.id) && parsed.name) return parsed;
    }
  } catch {
    // ignore
  }
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const id = Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
  const identity = { id, name: randomFanName().slice(0, 19) + '-' + Math.random().toString(36).slice(2, 6) };
  write(IDENTITY_KEY, JSON.stringify(identity));
  return identity;
}

export async function saveIdentity({ id, name }: UserIdentity, restore = false): Promise<UserIdentity> {
  name = name.trim();
  if (!name || !/^[a-f0-9]{32}$/.test(id)) throw new Error('请检查花名和新版身份口令');
  if (!local) name = (await api('identity', { secret: id, name, restore })).name;
  const identity = { id, name };
  write(IDENTITY_KEY, JSON.stringify(identity));
  return identity;
}

export function exportIdentityCode(identity: UserIdentity): string {
  return `${identity.id}::${identity.name}`;
}

const SEED_COMMENTS: CommentItem[] = [
  {
    id: 'seed-1',
    quoteId: 'q001',
    authorName: '深夜读论文的达学研究员',
    content: '香槟和灭火器同时备好，这就是达学精髓：一边看见星辰大海，一边系紧安全带。',
    createdAt: '2026-12-16T08:12:00.000Z',
    reactions: { clap: 24, like: 15, love: 8 },
  },
  {
    id: 'seed-2',
    quoteId: 'q001',
    authorName: '正在对齐的 Claude 饲养员',
    content: '每次焦虑的时候打开《Machines of Loving Grace》，就像喝了一杯温热的燕麦拿铁。',
    createdAt: '2026-12-16T09:30:00.000Z',
    reactions: { love: 16, like: 9 },
  },
  {
    id: 'seed-3',
    quoteId: 'q002',
    authorName: '数据中心里的天才之国居民',
    content: '“数据中心里的天才之国”绝对是 2024 年最浪漫也最让人脊背发凉的科技比喻，没有之一。',
    createdAt: '2026-12-16T10:05:00.000Z',
    reactions: { clap: 31, thinking: 12 },
  },
  {
    id: 'seed-4',
    quoteId: 'q005',
    authorName: '第 402 号安全护栏工',
    content: '看完这条默默打开了简历，然后顺手给 Dario 贴了个破防表情。',
    createdAt: '2026-12-16T11:20:00.000Z',
    reactions: { laugh: 26, cry: 19 },
  },
];

function readLocalComments(): CommentItem[] {
  try {
    const raw = read(COMMENTS_KEY);
    if (raw) return JSON.parse(raw) as CommentItem[];
  } catch {
    // ignore
  }
  write(COMMENTS_KEY, JSON.stringify(SEED_COMMENTS));
  return SEED_COMMENTS;
}

function writeLocalComments(list: CommentItem[]): void {
  write(COMMENTS_KEY, JSON.stringify(list));
}

function readLocalQuoteReactions(): Record<string, Partial<Record<DarioMood, number>>> {
  try {
    const raw = read(QUOTE_REACTIONS_KEY);
    if (raw) return JSON.parse(raw) as Record<string, Partial<Record<DarioMood, number>>>;
  } catch {
    // ignore
  }
  const initial: Record<string, Partial<Record<DarioMood, number>>> = {
    q001: { optimistic: 42, visionary: 19, geek: 8 },
    q002: { visionary: 56, worried: 14, geek: 11 },
    q003: { worried: 39, calm: 17 },
    q004: { geek: 48, calm: 12 },
    q005: { calm: 33, shrug: 15 },
    q006: { shrug: 41, calm: 18 },
  };
  write(QUOTE_REACTIONS_KEY, JSON.stringify(initial));
  return initial;
}

function writeLocalQuoteReactions(map: Record<string, Partial<Record<DarioMood, number>>>): void {
  write(QUOTE_REACTIONS_KEY, JSON.stringify(map));
}

export async function fetchQuoteData(quoteId: string): Promise<{
  comments: CommentItem[];
  quoteReactions: Partial<Record<DarioMood, number>>;
  mode: 'cloud' | 'local';
}> {
  if (!local) return { ...await api('quotes/' + quoteId), mode: 'cloud' };

  const all = readLocalComments();
  const reactionsMap = readLocalQuoteReactions();
  return {
    comments: all.filter((c) => c.quoteId === quoteId),
    quoteReactions: reactionsMap[quoteId] ?? {},
    mode: 'local',
  };
}

export async function postComment(
  quoteId: string,
  identity: UserIdentity,
  content: string,
): Promise<CommentItem> {
  if (!local) return api('quotes/' + quoteId + '/comments', { secret: identity.id, name: identity.name, content });

  const item: CommentItem = {
    id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    quoteId,
    authorName: identity.name,
    content,
    createdAt: new Date().toISOString(),
    reactions: {},
  };
  const all = readLocalComments();
  all.unshift(item);
  writeLocalComments(all);
  return item;
}

export async function addCommentReaction(
  commentId: string,
  emoji: CommentEmoji,
): Promise<Partial<Record<CommentEmoji, number>>> {
  if (!local) return (await api('comments/' + commentId + '/react', { emoji })).reactions;

  const all = readLocalComments();
  const target = all.find((c) => c.id === commentId);
  if (target) {
    target.reactions[emoji] = (target.reactions[emoji] ?? 0) + 1;
    writeLocalComments(all);
    return { ...target.reactions };
  }
  return {};
}

export async function addQuoteReaction(
  quoteId: string,
  mood: DarioMood,
): Promise<Partial<Record<DarioMood, number>>> {
  if (!local) return (await api('quotes/' + quoteId + '/react', { mood })).reactions;

  const map = readLocalQuoteReactions();
  const current = map[quoteId] ?? {};
  current[mood] = (current[mood] ?? 0) + 1;
  map[quoteId] = current;
  writeLocalQuoteReactions(map);
  return { ...current };
}

export function getTotalReactions(reactions: Partial<Record<string, number>>): number {
  return Object.values(reactions).reduce<number>((sum, n) => sum + (n ?? 0), 0);
}

const VISIT_SESSION_KEY = 'dario_daily_visited_v1';
const LOCAL_VISITS_KEY = 'dario_daily_local_visits_v1';

/** 记录或读取全站访客数（同一会话只计一次，避免刷新刷票） */
export async function trackVisit(): Promise<number | null> {
  let alreadyCounted = false;
  try {
    alreadyCounted = sessionStorage.getItem(VISIT_SESSION_KEY) === '1';
  } catch {
    // ignore
  }

  if (!local) {
    try {
      const data = await api('stats', alreadyCounted ? undefined : {});
      if (!alreadyCounted) {
        try { sessionStorage.setItem(VISIT_SESSION_KEY, '1'); } catch { /* ignore */ }
      }
      return typeof data.visits === 'number' ? data.visits : null;
    } catch {
      return null;
    }
  }

  const current = Number(read(LOCAL_VISITS_KEY) || '42');
  const next = alreadyCounted ? current : current + 1;
  if (!alreadyCounted) {
    write(LOCAL_VISITS_KEY, String(next));
    try { sessionStorage.setItem(VISIT_SESSION_KEY, '1'); } catch { /* ignore */ }
  }
  return next;
}

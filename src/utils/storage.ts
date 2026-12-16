import type { CommentItem, DarioMood, UserIdentity } from '../types';

const IDENTITY_KEY = 'dario_daily_identity_v1';
const COMMENTS_KEY = 'dario_daily_comments_v1';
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

function randomToken(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let out = 'dario-';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function randomFanName(): string {
  const p = FAN_PREFIXES[Math.floor(Math.random() * FAN_PREFIXES.length)];
  const n = FAN_NOUNS[Math.floor(Math.random() * FAN_NOUNS.length)];
  return `${p}${n}`;
}

export function getOrCreateIdentity(): UserIdentity {
  try {
    const raw = localStorage.getItem(IDENTITY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UserIdentity;
      if (parsed.id && parsed.name) return parsed;
    }
  } catch {
    // ignore
  }
  const identity: UserIdentity = {
    id: randomToken(),
    name: randomFanName(),
  };
  localStorage.setItem(IDENTITY_KEY, JSON.stringify(identity));
  return identity;
}

export function saveIdentity(identity: UserIdentity): UserIdentity {
  const clean: UserIdentity = {
    id: identity.id.trim() || randomToken(),
    name: identity.name.trim().slice(0, 24) || randomFanName(),
  };
  localStorage.setItem(IDENTITY_KEY, JSON.stringify(clean));
  return clean;
}

export function exportIdentityCode(identity: UserIdentity): string {
  return `${identity.id}::${identity.name}`;
}

export function importIdentityCode(code: string): UserIdentity | null {
  const trimmed = code.trim();
  if (!trimmed.includes('::')) return null;
  const [id, ...rest] = trimmed.split('::');
  const name = rest.join('::').trim();
  if (!id || !name) return null;
  return saveIdentity({ id, name });
}

const SEED_COMMENTS: CommentItem[] = [
  {
    id: 'seed-1',
    quoteId: 'q001',
    authorId: 'dario-poet01',
    authorName: '深夜读论文的达学研究员',
    content: '别人画饼像在融资，Dario 画饼像在写一篇温柔的生物学综述，看完甚至想回去补本科分子生物学。',
    createdAt: '2026-12-16T08:12:00.000Z',
    reactions: { optimistic: 24, geek: 11, visionary: 8 },
  },
  {
    id: 'seed-2',
    quoteId: 'q001',
    authorId: 'dario-fan02',
    authorName: '正在对齐的 Claude 饲养员',
    content: '每次焦虑的时候打开《Machines of Loving Grace》，就像喝了一杯温热的燕麦拿铁。',
    createdAt: '2026-12-16T09:30:00.000Z',
    reactions: { calm: 15, optimistic: 9 },
  },
  {
    id: 'seed-3',
    quoteId: 'q002',
    authorId: 'dario-poet02',
    authorName: '数据中心里的天才之国居民',
    content: '“数据中心里的天才之国”绝对是 2024 年最浪漫也最让人脊背发凉的科技比喻，没有之一。',
    createdAt: '2026-12-16T10:05:00.000Z',
    reactions: { visionary: 31, worried: 12 },
  },
  {
    id: 'seed-4',
    quoteId: 'q003',
    authorId: 'dario-guard01',
    authorName: '第 402 号安全护栏工',
    content: '硅谷人均加速主义狂热分子里，唯一一个每天皱着眉头提醒大家系好安全带的大家长。',
    createdAt: '2026-12-16T11:20:00.000Z',
    reactions: { worried: 22, calm: 14 },
  },
];

function readLocalComments(): CommentItem[] {
  try {
    const raw = localStorage.getItem(COMMENTS_KEY);
    if (raw) return JSON.parse(raw) as CommentItem[];
  } catch {
    // ignore
  }
  localStorage.setItem(COMMENTS_KEY, JSON.stringify(SEED_COMMENTS));
  return SEED_COMMENTS;
}

function writeLocalComments(list: CommentItem[]): void {
  localStorage.setItem(COMMENTS_KEY, JSON.stringify(list));
}

function readLocalQuoteReactions(): Record<string, Partial<Record<DarioMood, number>>> {
  try {
    const raw = localStorage.getItem(QUOTE_REACTIONS_KEY);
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
  localStorage.setItem(QUOTE_REACTIONS_KEY, JSON.stringify(initial));
  return initial;
}

function writeLocalQuoteReactions(map: Record<string, Partial<Record<DarioMood, number>>>): void {
  localStorage.setItem(QUOTE_REACTIONS_KEY, JSON.stringify(map));
}

/**
 * 优先请求 Cloudflare Pages Functions API；
 * 本地纯前端开发无后端时自动降级到 localStorage。
 */
export async function fetchQuoteData(quoteId: string): Promise<{
  comments: CommentItem[];
  quoteReactions: Partial<Record<DarioMood, number>>;
  mode: 'cloud' | 'local';
}> {
  try {
    const res = await fetch(`/api/quotes/${encodeURIComponent(quoteId)}`, {
      headers: { Accept: 'application/json' },
    });
    if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
      const data = (await res.json()) as {
        comments: CommentItem[];
        quoteReactions: Partial<Record<DarioMood, number>>;
      };
      return { ...data, mode: 'cloud' };
    }
  } catch {
    // fallback to local
  }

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
  try {
    const res = await fetch(`/api/quotes/${encodeURIComponent(quoteId)}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        authorId: identity.id,
        authorName: identity.name,
        content,
      }),
    });
    if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
      return (await res.json()) as CommentItem;
    }
  } catch {
    // fallback to local
  }

  const item: CommentItem = {
    id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    quoteId,
    authorId: identity.id,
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
  mood: DarioMood,
): Promise<Partial<Record<DarioMood, number>>> {
  try {
    const res = await fetch(`/api/comments/${encodeURIComponent(commentId)}/react`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mood }),
    });
    if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
      const data = (await res.json()) as { reactions: Partial<Record<DarioMood, number>> };
      return data.reactions;
    }
  } catch {
    // fallback to local
  }

  const all = readLocalComments();
  const target = all.find((c) => c.id === commentId);
  if (target) {
    target.reactions[mood] = (target.reactions[mood] ?? 0) + 1;
    writeLocalComments(all);
    return { ...target.reactions };
  }
  return {};
}

export async function addQuoteReaction(
  quoteId: string,
  mood: DarioMood,
): Promise<Partial<Record<DarioMood, number>>> {
  try {
    const res = await fetch(`/api/quotes/${encodeURIComponent(quoteId)}/react`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mood }),
    });
    if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
      const data = (await res.json()) as { reactions: Partial<Record<DarioMood, number>> };
      return data.reactions;
    }
  } catch {
    // fallback to local
  }

  const map = readLocalQuoteReactions();
  const current = map[quoteId] ?? {};
  current[mood] = (current[mood] ?? 0) + 1;
  map[quoteId] = current;
  writeLocalQuoteReactions(map);
  return { ...current };
}

export function getTotalReactions(reactions: Partial<Record<DarioMood, number>>): number {
  return Object.values(reactions).reduce((sum, n) => sum + (n ?? 0), 0);
}

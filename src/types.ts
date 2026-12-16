export type DarioMood =
  | 'optimistic'
  | 'worried'
  | 'geek'
  | 'calm'
  | 'shrug'
  | 'visionary';

export type CommentEmoji =
  | 'like'
  | 'love'
  | 'laugh'
  | 'clap'
  | 'cry'
  | 'thinking';

export interface Almanac {
  yi: string;
  ji: string;
}

export interface Quote {
  id: string;
  en: string;
  zh: string;
  source: string;
  date: string;
  url: string;
  mood: DarioMood;
  tags: string[];
  almanac?: Almanac;
}

export interface CommentItem {
  id: string;
  quoteId: string;
  authorId: string;
  authorName: string;
  content: string;
  createdAt: string;
  reactions: Partial<Record<CommentEmoji, number>>;
}

export interface UserIdentity {
  id: string;
  name: string;
}

export type DisplayLang = 'both' | 'zh' | 'en';

export type DarioMood =
  | 'optimistic'
  | 'worried'
  | 'geek'
  | 'calm'
  | 'shrug'
  | 'visionary';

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
  reactions: Partial<Record<DarioMood, number>>;
}

export interface UserIdentity {
  id: string;
  name: string;
}

export type DisplayLang = 'both' | 'zh' | 'en';

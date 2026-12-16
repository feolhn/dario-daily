import React, { useState } from 'react';
import type { CommentEmoji, DarioMood } from '../types';

export interface MoodMeta {
  id: DarioMood;
  label: string;
  enLabel: string;
  hint: string;
  bg: string;
  accent: string;
}

export const MOOD_LIST: MoodMeta[] = [
  {
    id: 'optimistic',
    label: '眼里有光达',
    enLabel: 'Optimistic',
    hint: '压缩百年科学史',
    bg: '#F3E6D8',
    accent: '#D97757',
  },
  {
    id: 'worried',
    label: '扶额忧虑达',
    enLabel: 'Safety First',
    hint: '又在担心对齐了',
    bg: '#E8E4DC',
    accent: '#7A6B5D',
  },
  {
    id: 'geek',
    label: '推眼镜达',
    enLabel: 'Scaling Law',
    hint: '这就是物理学',
    bg: '#E3E7E3',
    accent: '#4F6354',
  },
  {
    id: 'calm',
    label: '温和坚定达',
    enLabel: 'Grounded',
    hint: '不炒作，讲科学',
    bg: '#EFECE4',
    accent: '#8C6E54',
  },
  {
    id: 'shrug',
    label: '无奈摊手达',
    enLabel: 'No Comment',
    hint: '别问发布会了',
    bg: '#EBE5DE',
    accent: '#9E5B45',
  },
  {
    id: 'visionary',
    label: '画大饼达',
    enLabel: 'Datacenter Genius',
    hint: '未来两年会很疯狂',
    bg: '#EDE4D9',
    accent: '#C4623F',
  },
];

export const MOOD_MAP: Record<DarioMood, MoodMeta> = Object.fromEntries(
  MOOD_LIST.map((m) => [m.id, m]),
) as Record<DarioMood, MoodMeta>;

export interface EmojiMeta {
  id: CommentEmoji;
  label: string;
}

export const EMOJI_LIST: EmojiMeta[] = [
  { id: 'like', label: '赞同' },
  { id: 'love', label: '比心' },
  { id: 'laugh', label: '笑哭' },
  { id: 'clap', label: '拍案叫绝' },
  { id: 'cry', label: '破防了' },
  { id: 'thinking', label: '思考中' },
];

export const EMOJI_MAP: Record<CommentEmoji, EmojiMeta> = Object.fromEntries(
  EMOJI_LIST.map((e) => [e.id, e]),
) as Record<CommentEmoji, EmojiMeta>;

interface DarioStickerProps {
  mood: DarioMood;
  size?: number;
  className?: string;
}

/** 语录页漫画风贴纸：加载 public/stickers/{mood}.png */
export const DarioSticker: React.FC<DarioStickerProps> = ({
  mood,
  size = 88,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const meta = MOOD_MAP[mood];

  if (!imgFailed) {
    return (
      <img
        src={`/stickers/${mood}.png`}
        alt={meta.label}
        width={size}
        height={size}
        className={`dario-sticker-img ${className}`}
        style={{ width: size, height: size }}
        onError={() => setImgFailed(true)}
        draggable={false}
      />
    );
  }

  return (
    <span
      className={`dario-sticker-fallback ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: meta.bg,
        borderColor: meta.accent,
        color: '#141413',
      }}
    >
      <span className="fallback-zh">{meta.label}</span>
    </span>
  );
};

interface DarioEmojiProps {
  emoji: CommentEmoji;
  size?: number;
  className?: string;
}

/** 评论区 Q 版互动 Emoji：加载 public/emojis/{emoji}.png */
export const DarioEmoji: React.FC<DarioEmojiProps> = ({
  emoji,
  size = 24,
  className = '',
}) => {
  const meta = EMOJI_MAP[emoji];
  return (
    <img
      src={`/emojis/${emoji}.png`}
      alt={meta.label}
      width={size}
      height={size}
      className={`dario-emoji-img ${className}`}
      style={{ width: size, height: size }}
      draggable={false}
    />
  );
};

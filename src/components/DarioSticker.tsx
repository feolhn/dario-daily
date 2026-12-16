import React, { useState } from 'react';
import type { DarioMood } from '../types';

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

interface DarioStickerProps {
  mood: DarioMood;
  size?: number;
  className?: string;
}

/**
 * 直接读取 public/stickers/{mood}.png（用户生图后放入即可自动生效）。
 * 在图片尚未放入前，显示极简文字印章占位，不额外绘制 SVG。
 */
export const DarioSticker: React.FC<DarioStickerProps> = ({
  mood,
  size = 88,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const meta = MOOD_MAP[mood];
  const isMini = size <= 28;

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
      className={`dario-sticker-fallback ${isMini ? 'is-mini' : ''} ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: meta.bg,
        borderColor: meta.accent,
        color: '#141413',
      }}
      title={`请放入 public/stickers/${mood}.png`}
    >
      {isMini ? meta.label.slice(0, 1) : (
        <>
          <span className="fallback-zh">{meta.label}</span>
          <span className="fallback-en">{mood}.png</span>
        </>
      )}
    </span>
  );
};

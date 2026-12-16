import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import type { CommentEmoji, CommentItem, DisplayLang, Quote } from '../types';
import { MOOD_MAP } from './DarioSticker';
import { getTotalReactions } from '../utils/storage';

interface ShareCardModalProps {
  quote: Quote;
  lang: DisplayLang;
  topComment?: CommentItem;
  /** 若传入具体评论，则切换为「评论占大头、原文占小头」的小红书风评论分享卡 */
  comment?: CommentItem;
  onClose: () => void;
}

/** 中文按字符折行 */
function breakChineseLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  let line = '';
  for (const ch of Array.from(text)) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line.length > 0) {
      lines.push(line);
      line = ch;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** 英文按单词折行，避免把单词拦腰截断 */
function breakEnglishLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';

  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line.length > 0) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function getShareUrl(quoteId: string): string {
  let origin = 'https://dario-daily.pages.dev';
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host && host !== 'localhost' && host !== '127.0.0.1' && !host.startsWith('192.168.')) {
      origin = window.location.origin;
    }
  }
  return `${origin}/?q=${encodeURIComponent(quoteId)}`;
}

function getTopEmoji(reactions: Partial<Record<CommentEmoji, number>>): CommentEmoji {
  const sorted = (Object.entries(reactions) as [CommentEmoji, number][])
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);
  return sorted[0]?.[0] ?? 'like';
}

export const ShareCardModal: React.FC<ShareCardModalProps> = ({
  quote,
  lang,
  topComment,
  comment,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [includeComment, setIncludeComment] = useState(Boolean(topComment));
  const [dataUrl, setDataUrl] = useState<string>('');
  const [status, setStatus] = useState('');

  const isCommentMode = Boolean(comment);

  useEffect(() => {
    let cancelled = false;

    async function renderCard() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const shareUrl = getShareUrl(quote.id);
      const [stickerImg, qrDataUrl] = await Promise.all([
        loadImage(`/stickers/${quote.mood}.png`),
        QRCode.toDataURL(shareUrl, {
          width: 240,
          margin: 1,
          color: { dark: '#141413', light: '#FFFFFF' },
        }),
      ]);
      const qrImg = await loadImage(qrDataUrl);
      if (cancelled) return;

      if (comment) {
        await drawCommentCard(canvas, ctx, quote, lang, comment, stickerImg, qrImg);
      } else {
        drawQuoteCard(canvas, ctx, quote, lang, includeComment ? topComment : undefined, stickerImg, qrImg);
      }

      if (!cancelled) {
        setDataUrl(canvas.toDataURL('image/png'));
      }
    }

    renderCard();
    return () => {
      cancelled = true;
    };
  }, [quote, lang, includeComment, topComment, comment]);

  const fileName = comment ? `dario-comment-${comment.id}.png` : `dario-daily-${quote.id}.png`;

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.download = fileName;
    link.href = dataUrl;
    link.click();
    setStatus('分享图已保存');
  };

  const handleNativeShare = async () => {
    if (!canvasRef.current || !navigator.share) {
      handleDownload();
      return;
    }
    canvasRef.current.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], fileName, { type: 'image/png' });
      try {
        await navigator.share({
          title: 'Dario Daily · 达选',
          text: comment
            ? `${comment.content} — ${comment.authorName}`
            : `${quote.zh} — Dario Amodei`,
          files: [file],
        });
      } catch {
        // user cancelled
      }
    }, 'image/png');
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{isCommentMode ? '生成达选锐评卡' : '生成达选分享卡'}</h3>
          <button type="button" className="text-btn" onClick={onClose}>
            关闭
          </button>
        </div>

        {!isCommentMode && topComment && (
          <label className="share-toggle">
            <input
              type="checkbox"
              checked={includeComment}
              onChange={(e) => setIncludeComment(e.target.checked)}
            />
            <span>带上置顶神评一起分享</span>
          </label>
        )}

        <div className="share-preview-wrap">
          <canvas ref={canvasRef} className="hidden-canvas" />
          {dataUrl && (
            <img src={dataUrl} alt="达选分享卡预览" className="share-preview-img" />
          )}
        </div>

        <p className="share-hint">手机端也可以直接长按上方图片保存转发（扫码直达本条语录）</p>
        {status && <p className="identity-tip">{status}</p>}

        <div className="modal-actions">
          <button type="button" className="pill-btn secondary" onClick={handleDownload}>
            下载高清图片
          </button>
          <button type="button" className="pill-btn primary" onClick={handleNativeShare}>
            一键转发
          </button>
        </div>
      </div>
    </div>
  );
};

/** 模式 A：小红书风「评论占大头，原文占小头」分享卡 */
async function drawCommentCard(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  quote: Quote,
  lang: DisplayLang,
  comment: CommentItem,
  stickerImg: HTMLImageElement | null,
  qrImg: HTMLImageElement | null,
) {
  const W = 900;
  const OUTER = 48;
  const CARD_W = W - OUTER * 2;
  const INNER_PAD = 56;
  const topEmoji = getTopEmoji(comment.reactions);
  const totalReactions = getTotalReactions(comment.reactions);
  const emojiImg = await loadImage(`/emojis/${topEmoji}.png`);

  // 根据评论长度动态调整字号与高度
  const isLong = comment.content.length > 90;
  const commentFont = isLong
    ? '500 42px "Noto Serif SC", "PingFang SC", sans-serif'
    : '500 52px "Noto Serif SC", "PingFang SC", sans-serif';
  const commentLineH = isLong ? 68 : 82;

  ctx.font = commentFont;
  const commentLines = breakChineseLines(ctx, comment.content, CARD_W - INNER_PAD * 2);

  const commentTextH = commentLines.length * commentLineH;
  const mainCardH = Math.max(760, commentTextH + 340);
  const refCardH = 196;
  const H = OUTER + mainCardH + 36 + refCardH + OUTER;

  canvas.width = W;
  canvas.height = H;

  // 背景底色（Anthropic 暖燕麦纸色）
  ctx.fillStyle = '#F3F1EA';
  ctx.fillRect(0, 0, W, H);

  // === 上方主卡：评论占大头（细描边圆角框）===
  const mainX = OUTER;
  const mainY = OUTER;
  ctx.fillStyle = '#FAF9F5';
  ctx.strokeStyle = '#CFCBC0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(mainX, mainY, CARD_W, mainCardH, 32);
  ctx.fill();
  ctx.stroke();

  // 右上角浮雕徽标（压在线条上，还原小红书评论卡质感）
  const badgeText = '✦ 达选锐评';
  ctx.font = '600 24px "Noto Serif SC", sans-serif';
  const badgeW = ctx.measureText(badgeText).width + 36;
  ctx.fillStyle = '#F3F1EA';
  ctx.fillRect(mainX + CARD_W - badgeW - 36, mainY - 18, badgeW, 36);
  ctx.fillStyle = '#73716A';
  ctx.fillText(badgeText, mainX + CARD_W - badgeW - 18, mainY + 8);

  // 评论正文（在主卡中部偏上留出大面积呼吸感）
  const bodyAreaTop = mainY + 110;
  const bodyAreaH = mainCardH - 250;
  let cy = bodyAreaTop + Math.max(0, (bodyAreaH - commentTextH) / 2) + (isLong ? 38 : 48);

  ctx.fillStyle = '#141413';
  ctx.font = commentFont;
  for (const line of commentLines) {
    ctx.fillText(line, mainX + INNER_PAD, cy);
    cy += commentLineH;
  }

  // 主卡底部：左侧作者花名（+ 达学诗人标签），右侧 Q 版 Dario Emoji + 贴纸总数
  const metaY = mainY + mainCardH - 54;
  ctx.fillStyle = '#4A4842';
  ctx.font = '500 28px "PingFang SC", "Noto Serif SC", sans-serif';
  const authorLabel = totalReactions >= 15 ? `${comment.authorName}  ✦ 达学诗人` : comment.authorName;
  const countStr = String(totalReactions);
  ctx.save();
  ctx.font = '600 28px -apple-system, BlinkMacSystemFont, sans-serif';
  const countW = ctx.measureText(countStr).width;
  const countX = mainX + CARD_W - INNER_PAD - countW;
  ctx.fillText(countStr, countX, metaY);
  ctx.restore();
  const authorX = mainX + INNER_PAD;
  ctx.fillText(authorLabel, authorX, metaY, countX - 54 - 16 - authorX);

  if (emojiImg) {
    ctx.drawImage(emojiImg, countX - 54, metaY - 34, 44, 44);
  }

  // === 下方小卡：原文占小头（白底圆角条 + 漫画贴纸 + 原文 + 二维码）===
  const refY = mainY + mainCardH + 36;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(mainX, refY, CARD_W, refCardH, 24);
  ctx.fill();

  // 左侧漫画风 Dario 贴纸缩略图
  const thumbSize = 128;
  const thumbX = mainX + 28;
  const thumbY = refY + (refCardH - thumbSize) / 2;
  ctx.fillStyle = MOOD_MAP[quote.mood].bg;
  ctx.beginPath();
  ctx.roundRect(thumbX, thumbY, thumbSize, thumbSize, 18);
  ctx.fill();
  if (stickerImg) {
    ctx.drawImage(stickerImg, thumbX + 6, thumbY + 6, thumbSize - 12, thumbSize - 12);
  }

  // 右侧二维码（扫码直达对应语录）
  const qrSize = 120;
  const qrX = mainX + CARD_W - 28 - qrSize;
  const qrY = refY + (refCardH - qrSize) / 2;
  if (qrImg) {
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
  }

  // 中间两行原文摘要 + 出处
  const textX = thumbX + thumbSize + 24;
  const textMaxW = qrX - textX - 24;
  const previewRaw = lang === 'en' ? `"${quote.en}"` : `“${quote.zh}”`;
  ctx.fillStyle = '#141413';
  ctx.font = '500 25px "Noto Serif SC", "PingFang SC", sans-serif';
  const quoteLines = (lang === 'en'
    ? breakEnglishLines(ctx, previewRaw, textMaxW)
    : breakChineseLines(ctx, previewRaw, textMaxW)
  ).slice(0, 2);

  if (quoteLines.length === 2 && previewRaw.length > quoteLines.join('').length) {
    quoteLines[1] = quoteLines[1].slice(0, -1) + '…';
  }

  let qy = refY + 64;
  for (const line of quoteLines) {
    ctx.fillText(line, textX, qy);
    qy += 38;
  }

  ctx.fillStyle = '#8C8980';
  ctx.font = '400 21px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(`@Dario Amodei · ${quote.source}`, textX, refY + refCardH - 36, textMaxW);
}

/** 模式 B：经典「达选语录」分享卡 */
function drawQuoteCard(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  quote: Quote,
  lang: DisplayLang,
  topComment: CommentItem | undefined,
  stickerImg: HTMLImageElement | null,
  qrImg: HTMLImageElement | null,
) {
  const W = 900;
  const PAD_X = 80;
  const CONTENT_W = W - PAD_X * 2;
  const moodMeta = MOOD_MAP[quote.mood];

  const zhFont = '500 42px "Noto Serif SC", "Songti SC", Georgia, serif';
  const enPrimaryFont = '500 38px Newsreader, Georgia, serif';
  const enSubFont = 'italic 400 27px Newsreader, Georgia, serif';
  const commentFont = '400 28px "Noto Serif SC", sans-serif';

  let zhLines: string[] = [];
  let enLines: string[] = [];
  let commentLines: string[] = [];

  if (lang !== 'en') {
    ctx.font = zhFont;
    zhLines = breakChineseLines(ctx, `“${quote.zh}”`, CONTENT_W);
  }
  if (lang !== 'zh') {
    ctx.font = lang === 'en' ? enPrimaryFont : enSubFont;
    enLines = breakEnglishLines(ctx, quote.en, CONTENT_W);
  }
  if (topComment) {
    ctx.font = commentFont;
    commentLines = breakChineseLines(ctx, topComment.content, CONTENT_W - 36);
  }

  const zhLineH = 66;
  const enLineH = lang === 'en' ? 54 : 42;
  const commentLineH = 44;

  let totalH = 372;
  if (zhLines.length > 0) totalH += zhLines.length * zhLineH + 26;
  if (enLines.length > 0) totalH += enLines.length * enLineH + 24;
  totalH += 56;
  if (quote.almanac) totalH += 148;
  if (commentLines.length > 0) totalH += 94 + commentLines.length * commentLineH + 24;
  totalH += 210;

  const H = Math.max(1180, totalH);
  canvas.width = W;
  canvas.height = H;

  ctx.fillStyle = '#FAF9F5';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#E5E2D8';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  ctx.fillStyle = '#141413';
  ctx.font = '700 26px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText('DAXUAN  ·  DARIO DAILY', PAD_X, 104);

  const todayStr = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  ctx.fillStyle = '#73716A';
  ctx.font = '400 22px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(todayStr, W - PAD_X - ctx.measureText(todayStr).width, 104);

  ctx.strokeStyle = '#E5E2D8';
  ctx.beginPath();
  ctx.moveTo(PAD_X, 134);
  ctx.lineTo(W - PAD_X, 134);
  ctx.stroke();

  ctx.fillStyle = '#D97757';
  ctx.font = '600 22px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(`DAILY QUOTE · ${moodMeta.enLabel.toUpperCase()}`, PAD_X, 212);

  ctx.fillStyle = moodMeta.bg;
  ctx.beginPath();
  ctx.roundRect(PAD_X, 232, 310, 46, 23);
  ctx.fill();
  ctx.fillStyle = '#141413';
  ctx.font = '500 21px "Noto Serif SC", sans-serif';
  ctx.fillText(`${moodMeta.label} · ${moodMeta.hint}`, PAD_X + 20, 263);

  if (stickerImg) {
    ctx.drawImage(stickerImg, W - PAD_X - 156, 162, 156, 156);
  }

  let cursorY = 382;

  if (zhLines.length > 0) {
    ctx.fillStyle = '#141413';
    ctx.font = zhFont;
    for (const line of zhLines) {
      ctx.fillText(line, PAD_X, cursorY);
      cursorY += zhLineH;
    }
    cursorY += 20;
  }

  if (enLines.length > 0) {
    ctx.fillStyle = lang === 'en' ? '#141413' : '#57554E';
    ctx.font = lang === 'en' ? enPrimaryFont : enSubFont;
    for (const line of enLines) {
      ctx.fillText(line, PAD_X, cursorY);
      cursorY += enLineH;
    }
    cursorY += 18;
  }

  ctx.fillStyle = '#73716A';
  ctx.font = '500 23px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(`— Dario Amodei · ${quote.source} (${quote.date})`, PAD_X, cursorY + 10);
  cursorY += 56;

  if (quote.almanac) {
    ctx.fillStyle = '#F0EEE6';
    ctx.beginPath();
    ctx.roundRect(PAD_X, cursorY, CONTENT_W, 114, 18);
    ctx.fill();

    ctx.fillStyle = '#141413';
    ctx.font = '500 23px "Noto Serif SC", sans-serif';
    ctx.fillText(`宜  ${quote.almanac.yi}`, PAD_X + 28, cursorY + 46);
    ctx.fillStyle = '#57554E';
    ctx.fillText(`忌  ${quote.almanac.ji}`, PAD_X + 28, cursorY + 86);
    cursorY += 144;
  }

  if (commentLines.length > 0 && topComment) {
    const boxH = 74 + commentLines.length * commentLineH;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#E5E2D8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(PAD_X, cursorY, CONTENT_W, boxH, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#D97757';
    ctx.font = '600 19px -apple-system, BlinkMacSystemFont, sans-serif';
    const total = getTotalReactions(topComment.reactions);
    ctx.fillText(
      `TOP REFLECTION · ${topComment.authorName} · ${total} 贴纸`,
      PAD_X + 24,
      cursorY + 36,
      CONTENT_W - 48,
    );

    ctx.fillStyle = '#141413';
    ctx.font = commentFont;
    let cy = cursorY + 76;
    for (const line of commentLines) {
      ctx.fillText(line, PAD_X + 24, cy);
      cy += commentLineH;
    }
  }

  const footerTop = H - 186;
  ctx.strokeStyle = '#E5E2D8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAD_X, footerTop);
  ctx.lineTo(W - PAD_X, footerTop);
  ctx.stroke();

  ctx.fillStyle = '#141413';
  ctx.font = '600 24px "Noto Serif SC", sans-serif';
  ctx.fillText('长按识别二维码，抽今日达选', PAD_X, footerTop + 62);

  ctx.fillStyle = '#73716A';
  ctx.font = '400 20px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('dario-daily.pages.dev · Dario 精神学习站', PAD_X, footerTop + 98);

  ctx.fillStyle = '#9C988E';
  ctx.font = '400 17px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('Unofficial fan tribute · Not affiliated with Anthropic', PAD_X, footerTop + 130);

  if (qrImg) {
    const qrBox = 128;
    const qrX = W - PAD_X - qrBox;
    const qrY = footerTop + 22;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#E5E2D8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(qrX - 6, qrY - 6, qrBox + 12, qrBox + 12, 14);
    ctx.fill();
    ctx.stroke();
    ctx.drawImage(qrImg, qrX, qrY, qrBox, qrBox);
  }
}

import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import type { CommentItem, DisplayLang, Quote } from '../types';
import { MOOD_MAP } from './DarioSticker';
import { getTotalReactions } from '../utils/storage';

interface ShareCardModalProps {
  quote: Quote;
  lang: DisplayLang;
  topComment?: CommentItem;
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

function getShareUrl(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host && host !== 'localhost' && host !== '127.0.0.1' && !host.startsWith('192.168.')) {
      return window.location.origin;
    }
  }
  return 'https://dario-daily.pages.dev';
}

export const ShareCardModal: React.FC<ShareCardModalProps> = ({
  quote,
  lang,
  topComment,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [includeComment, setIncludeComment] = useState(Boolean(topComment));
  const [dataUrl, setDataUrl] = useState<string>('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function renderCard() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const W = 900;
      const PAD_X = 80;
      const CONTENT_W = W - PAD_X * 2;
      const moodMeta = MOOD_MAP[quote.mood];
      const shareUrl = getShareUrl();

      // 先并行加载贴纸和二维码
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

      // === 第一步：预先测算各段行数与总高度（避免文字重叠或底部拥挤）===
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
      if (includeComment && topComment) {
        ctx.font = commentFont;
        commentLines = breakChineseLines(ctx, topComment.content, CONTENT_W - 36);
      }

      const zhLineH = 66;
      const enLineH = lang === 'en' ? 54 : 42;
      const commentLineH = 44;

      // 头部固定区：顶栏(140) + 贴纸情绪区(190) = 330，正文从 372 开始，绝不与贴纸重叠
      let totalH = 372;
      if (zhLines.length > 0) totalH += zhLines.length * zhLineH + 26;
      if (enLines.length > 0) totalH += enLines.length * enLineH + 24;
      totalH += 56; // 出处行
      if (quote.almanac) totalH += 148; // 今日达历
      if (commentLines.length > 0) totalH += 94 + commentLines.length * commentLineH + 24;
      totalH += 210; // 底部二维码页脚区 + 留白

      const H = Math.max(1180, totalH);
      canvas.width = W;
      canvas.height = H;

      // === 第二步：正式绘制 ===
      ctx.fillStyle = '#FAF9F5';
      ctx.fillRect(0, 0, W, H);

      // 细边框
      ctx.strokeStyle = '#E5E2D8';
      ctx.lineWidth = 2;
      ctx.strokeRect(36, 36, W - 72, H - 72);

      // 顶部品牌栏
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

      // 情绪标题与 Dario 贴纸并排独立区块（y: 164 ~ 318）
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

      // 正文起始位置：严格在贴纸下方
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

      // 出处
      ctx.fillStyle = '#73716A';
      ctx.font = '500 23px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(`— Dario Amodei · ${quote.source} (${quote.date})`, PAD_X, cursorY + 10);
      cursorY += 56;

      // 今日达历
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

      // 可选：神评上墙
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
        );

        ctx.fillStyle = '#141413';
        ctx.font = commentFont;
        let cy = cursorY + 76;
        for (const line of commentLines) {
          ctx.fillText(line, PAD_X + 24, cy);
          cy += commentLineH;
        }
      }

      // 底部页脚 + 二维码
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

      setDataUrl(canvas.toDataURL('image/png'));
    }

    renderCard();
    return () => {
      cancelled = true;
    };
  }, [quote, lang, includeComment, topComment]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.download = `dario-daily-${quote.id}.png`;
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
      const file = new File([blob], `dario-daily-${quote.id}.png`, { type: 'image/png' });
      try {
        await navigator.share({
          title: 'Dario Daily · 达选',
          text: `${quote.zh} — Dario Amodei`,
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
          <h3>生成达选分享卡</h3>
          <button type="button" className="text-btn" onClick={onClose}>
            关闭
          </button>
        </div>

        {topComment && (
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

        <p className="share-hint">手机端也可以直接长按上方图片保存转发</p>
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

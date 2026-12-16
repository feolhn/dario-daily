import React, { useEffect, useRef, useState } from 'react';
import type { CommentItem, DisplayLang, Quote } from '../types';
import { MOOD_MAP } from './DarioSticker';
import { getTotalReactions } from '../utils/storage';

interface ShareCardModalProps {
  quote: Quote;
  lang: DisplayLang;
  topComment?: CommentItem;
  onClose: () => void;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): number {
  const chars = Array.from(text);
  let line = '';
  let currentY = y;

  for (let i = 0; i < chars.length; i++) {
    const testLine = line + chars[i];
    if (ctx.measureText(testLine).width > maxWidth && line.length > 0) {
      ctx.fillText(line, x, currentY);
      line = chars[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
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
      const H = includeComment && topComment ? 1420 : 1200;
      canvas.width = W;
      canvas.height = H;

      // Anthropic 暖米白底色
      ctx.fillStyle = '#FAF9F5';
      ctx.fillRect(0, 0, W, H);

      // 细边框
      ctx.strokeStyle = '#E5E2D8';
      ctx.lineWidth = 2;
      ctx.strokeRect(36, 36, W - 72, H - 72);

      // 顶部栏
      ctx.fillStyle = '#141413';
      ctx.font = '600 28px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText('DAXUAN  ·  DARIO DAILY', 80, 108);

      const todayStr = new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
      ctx.fillStyle = '#73716A';
      ctx.font = '400 24px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(todayStr, W - 80 - ctx.measureText(todayStr).width, 108);

      // 顶部分割线
      ctx.strokeStyle = '#E5E2D8';
      ctx.beginPath();
      ctx.moveTo(80, 140);
      ctx.lineTo(W - 80, 140);
      ctx.stroke();

      // Dario 表情贴纸（右上角）
      const moodMeta = MOOD_MAP[quote.mood];
      const stickerImg = await loadImage(`/stickers/${quote.mood}.png`);
      if (cancelled) return;

      if (stickerImg) {
        ctx.drawImage(stickerImg, W - 230, 172, 150, 150);
      } else {
        ctx.fillStyle = moodMeta.bg;
        ctx.beginPath();
        ctx.roundRect(W - 230, 178, 150, 64, 16);
        ctx.fill();
        ctx.fillStyle = '#141413';
        ctx.font = '500 22px "Noto Serif SC", Georgia, serif';
        ctx.fillText(moodMeta.label, W - 210, 218);
      }

      // 情绪小标题
      ctx.fillStyle = '#D97757';
      ctx.font = '600 22px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(`DAILY QUOTE · ${moodMeta.enLabel.toUpperCase()}`, 80, 210);

      let cursorY = 300;

      // 语录正文
      if (lang !== 'en') {
        ctx.fillStyle = '#141413';
        ctx.font = '500 44px "Noto Serif SC", "Songti SC", Georgia, serif';
        cursorY = wrapText(ctx, `“${quote.zh}”`, 80, cursorY, W - 160, 68);
        cursorY += 28;
      }

      if (lang !== 'zh') {
        ctx.fillStyle = lang === 'en' ? '#141413' : '#57554E';
        ctx.font =
          lang === 'en'
            ? '500 40px Newsreader, Georgia, serif'
            : 'italic 400 28px Newsreader, Georgia, serif';
        cursorY = wrapText(ctx, quote.en, 80, cursorY, W - 160, lang === 'en' ? 56 : 42);
        cursorY += 24;
      }

      // 出处
      ctx.fillStyle = '#73716A';
      ctx.font = '500 24px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(`— Dario Amodei · ${quote.source} (${quote.date})`, 80, cursorY + 12);
      cursorY += 72;

      // 今日达历
      if (quote.almanac) {
        ctx.fillStyle = '#F0EEE6';
        ctx.beginPath();
        ctx.roundRect(80, cursorY, W - 160, 118, 16);
        ctx.fill();

        ctx.fillStyle = '#141413';
        ctx.font = '500 24px "Noto Serif SC", sans-serif';
        ctx.fillText(`宜  ${quote.almanac.yi}`, 110, cursorY + 46);
        ctx.fillStyle = '#57554E';
        ctx.fillText(`忌  ${quote.almanac.ji}`, 110, cursorY + 88);
        cursorY += 156;
      }

      // 可选：神评上墙
      if (includeComment && topComment) {
        ctx.strokeStyle = '#E5E2D8';
        ctx.beginPath();
        ctx.moveTo(80, cursorY);
        ctx.lineTo(W - 80, cursorY);
        ctx.stroke();
        cursorY += 44;

        ctx.fillStyle = '#D97757';
        ctx.font = '600 20px -apple-system, BlinkMacSystemFont, sans-serif';
        const total = getTotalReactions(topComment.reactions);
        ctx.fillText(`TOP REFLECTION · ${topComment.authorName} · ${total} 贴纸`, 80, cursorY);
        cursorY += 40;

        ctx.fillStyle = '#2B2A27';
        ctx.font = '400 28px "Noto Serif SC", sans-serif';
        cursorY = wrapText(ctx, topComment.content, 80, cursorY, W - 160, 44);
      }

      // 页脚
      ctx.fillStyle = '#8C8980';
      ctx.font = '400 22px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText('dario-daily.pages.dev · 扫码或搜索「达选」开始每日精神学习', 80, H - 72);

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

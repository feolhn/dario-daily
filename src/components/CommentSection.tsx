import React, { useRef, useState } from 'react';
import type { CommentEmoji, CommentItem, UserIdentity } from '../types';
import { DarioEmoji, EMOJI_LIST, EMOJI_MAP } from './DarioSticker';
import {
  exportIdentityCode,
  getTotalReactions,
  importIdentityCode,
  saveIdentity,
} from '../utils/storage';

interface CommentSectionProps {
  comments: CommentItem[];
  identity: UserIdentity;
  onIdentityChange: (next: UserIdentity) => void;
  onSubmitComment: (content: string) => Promise<void>;
  onReactComment: (commentId: string, emoji: CommentEmoji) => Promise<void>;
}

const POET_THRESHOLD = 15;

export const CommentSection: React.FC<CommentSectionProps> = ({
  comments,
  identity,
  onIdentityChange,
  onSubmitComment,
  onReactComment,
}) => {
  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sortBy, setSortBy] = useState<'hot' | 'latest'>('hot');
  const [pickerCommentId, setPickerCommentId] = useState<string | null>(null);
  const [editingIdentity, setEditingIdentity] = useState(false);
  const [nameInput, setNameInput] = useState(identity.name);
  const [importInput, setImportInput] = useState('');
  const [identityTip, setIdentityTip] = useState('');

  const pressTimerRef = useRef<number | null>(null);

  const sortedComments = [...comments].sort((a, b) => {
    if (sortBy === 'hot') {
      const diff = getTotalReactions(b.reactions) - getTotalReactions(a.reactions);
      if (diff !== 0) return diff;
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || submitting) return;
    setSubmitting(true);
    try {
      await onSubmitComment(text);
      setDraft('');
    } finally {
      setSubmitting(false);
    }
  };

  // 手机端长按 420ms 弹出 Dario 贴纸盘
  const handleTouchStart = (commentId: string) => {
    if (pressTimerRef.current) window.clearTimeout(pressTimerRef.current);
    pressTimerRef.current = window.setTimeout(() => {
      setPickerCommentId(commentId);
      if (navigator.vibrate) navigator.vibrate(15);
    }, 420);
  };

  const handleTouchEnd = () => {
    if (pressTimerRef.current) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  };

  const handlePickEmoji = async (commentId: string, emoji: CommentEmoji) => {
    setPickerCommentId(null);
    await onReactComment(commentId, emoji);
  };

  const handleSaveName = () => {
    const next = saveIdentity({ ...identity, name: nameInput });
    onIdentityChange(next);
    setIdentityTip('花名已更新');
    setTimeout(() => setIdentityTip(''), 2000);
  };

  const handleCopyCode = async () => {
    const code = exportIdentityCode(identity);
    try {
      await navigator.clipboard.writeText(code);
      setIdentityTip('身份口令已复制，换手机可粘贴恢复');
    } catch {
      setIdentityTip(`你的口令：${code}`);
    }
    setTimeout(() => setIdentityTip(''), 3000);
  };

  const handleImportCode = () => {
    const parsed = importIdentityCode(importInput);
    if (!parsed) {
      setIdentityTip('口令格式不对（示例：dario-xxxx::你的花名）');
      return;
    }
    onIdentityChange(parsed);
    setNameInput(parsed.name);
    setImportInput('');
    setIdentityTip('身份已恢复！');
    setTimeout(() => setIdentityTip(''), 2500);
  };

  return (
    <section className="reflections-section" aria-label="社区锐评">
      <div className="section-header">
        <div>
          <p className="eyebrow">COMMUNITY REFLECTIONS</p>
          <h2 className="section-title">同行评议与达学锐评</h2>
        </div>
        <div className="sort-tabs" role="tablist">
          <button
            type="button"
            className={`sort-tab ${sortBy === 'hot' ? 'active' : ''}`}
            onClick={() => setSortBy('hot')}
          >
            热评
          </button>
          <button
            type="button"
            className={`sort-tab ${sortBy === 'latest' ? 'active' : ''}`}
            onClick={() => setSortBy('latest')}
          >
            最新
          </button>
        </div>
      </div>

      {/* 匿名身份栏 */}
      <div className="identity-bar">
        <span className="identity-label">
          当前以 <strong>{identity.name}</strong> 发言
        </span>
        <button
          type="button"
          className="text-btn"
          onClick={() => {
            setNameInput(identity.name);
            setEditingIdentity((v) => !v);
          }}
        >
          {editingIdentity ? '收起' : '改花名 / 身份口令'}
        </button>
      </div>

      {editingIdentity && (
        <div className="identity-drawer">
          <div className="identity-row">
            <input
              type="text"
              value={nameInput}
              maxLength={24}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="输入你的达粉花名"
              className="text-input"
            />
            <button type="button" className="pill-btn secondary" onClick={handleSaveName}>
              保存花名
            </button>
          </div>
          <div className="identity-row">
            <button type="button" className="text-btn" onClick={handleCopyCode}>
              复制我的身份口令（免注册换机用）
            </button>
          </div>
          <div className="identity-row">
            <input
              type="text"
              value={importInput}
              onChange={(e) => setImportInput(e.target.value)}
              placeholder="粘贴已有身份口令恢复马甲"
              className="text-input"
            />
            <button type="button" className="pill-btn secondary" onClick={handleImportCode}>
              恢复身份
            </button>
          </div>
          {identityTip && <p className="identity-tip">{identityTip}</p>}
        </div>
      )}

      {/* 发表评论 */}
      <form className="comment-form" onSubmit={handleSubmit}>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="写下你的达学感悟、吐槽或神评……（手机端长按任意评论可贴 Dario 表情）"
          rows={3}
          maxLength={280}
          className="comment-textarea"
        />
        <div className="comment-form-footer">
          <span className="char-count">{draft.length}/280</span>
          <button
            type="submit"
            className="pill-btn primary"
            disabled={!draft.trim() || submitting}
          >
            {submitting ? '提交中…' : '发布锐评'}
          </button>
        </div>
      </form>

      {/* 评论列表 */}
      <div className="comment-list">
        {sortedComments.length === 0 ? (
          <p className="empty-state">这条达选还没有评论，来做第一位达学诗人吧。</p>
        ) : (
          sortedComments.map((comment) => {
            const total = getTotalReactions(comment.reactions);
            const isPoet = total >= POET_THRESHOLD;
            const activeReactions = (Object.entries(comment.reactions) as [CommentEmoji, number][])
              .filter(([key, count]) => Boolean(EMOJI_MAP[key]) && count > 0)
              .sort((a, b) => b[1] - a[1]);

            return (
              <article
                key={comment.id}
                className={`comment-card ${pickerCommentId === comment.id ? 'is-picking' : ''}`}
                onTouchStart={() => handleTouchStart(comment.id)}
                onTouchEnd={handleTouchEnd}
                onTouchMove={handleTouchEnd}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setPickerCommentId((cur) => (cur === comment.id ? null : comment.id));
                }}
              >
                <div className="comment-meta">
                  <div className="comment-author-wrap">
                    <span className="comment-author">{comment.authorName}</span>
                    {isPoet && <span className="poet-badge">✦ 达学诗人</span>}
                  </div>
                  <time className="comment-time">
                    {new Date(comment.createdAt).toLocaleDateString('zh-CN', {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </time>
                </div>

                <p className="comment-content">{comment.content}</p>

                <div className="comment-reactions-row">
                  {activeReactions.map(([emoji, count]) => (
                    <button
                      key={emoji}
                      type="button"
                      className="reaction-chip"
                      title={EMOJI_MAP[emoji].label}
                      onClick={() => handlePickEmoji(comment.id, emoji)}
                    >
                      <DarioEmoji emoji={emoji} size={24} />
                      <span className="reaction-count">{count}</span>
                    </button>
                  ))}

                  <button
                    type="button"
                    className="reaction-add-btn"
                    onClick={() =>
                      setPickerCommentId((cur) => (cur === comment.id ? null : comment.id))
                    }
                  >
                    + 贴 Dario 表情
                  </button>
                </div>

                {/* 长按 / 点击弹出的 Q 版 Dario 互动 Emoji 盘 */}
                {pickerCommentId === comment.id && (
                  <div className="sticker-picker" role="menu" aria-label="选择 Dario 表情">
                    {EMOJI_LIST.map((e) => (
                      <button
                        key={e.id}
                        type="button"
                        className="sticker-picker-item"
                        onClick={() => handlePickEmoji(comment.id, e.id)}
                      >
                        <DarioEmoji emoji={e.id} size={44} />
                        <span>{e.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </section>
  );
};

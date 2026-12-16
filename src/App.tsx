import React, { useEffect, useMemo, useState } from 'react';
import rawQuotes from './data/quotes.json';
import type { CommentEmoji, CommentItem, DarioMood, DisplayLang, Quote, UserIdentity } from './types';
import { DarioSticker, MOOD_LIST, MOOD_MAP } from './components/DarioSticker';
import { CommentSection } from './components/CommentSection';
import { ShareCardModal } from './components/ShareCardModal';
import {
  addCommentReaction,
  addQuoteReaction,
  fetchQuoteData,
  getOrCreateIdentity,
  getTotalReactions,
  postComment,
  trackVisit,
} from './utils/storage';

const quotes = rawQuotes as Quote[];

function getDailyIndex(total: number): number {
  const now = new Date();
  const seed = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
  return seed % total;
}

function getInitialQuoteIndex(): number {
  try {
    const q = new URLSearchParams(window.location.search).get('q');
    if (q) {
      const idx = quotes.findIndex((item) => item.id === q);
      if (idx >= 0) return idx;
    }
  } catch {
    // ignore
  }
  return getDailyIndex(quotes.length);
}

type ViewTab = 'today' | 'archive' | 'submit';

export const App: React.FC = () => {
  const [lang, setLang] = useState<DisplayLang>('both');
  const [quoteIdx, setQuoteIdx] = useState<number>(getInitialQuoteIndex);
  const [visits, setVisits] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    trackVisit().then((count) => {
      if (active && count !== null) setVisits(count);
    });
    return () => {
      active = false;
    };
  }, []);

  function selectQuote(idx?: number) {
    const url = new URL(window.location.href);
    if (idx === undefined) url.searchParams.delete('q');
    else url.searchParams.set('q', quotes[idx].id);
    window.history.replaceState(window.history.state, '', url);
    setQuoteIdx(idx ?? getDailyIndex(quotes.length));
  }

  return <QuotePage key={quoteIdx} {...{ quoteIdx, selectQuote, lang, setLang, visits }} />;
};

// A different quote gets fresh comments, drafts and pending requests.
function QuotePage({ quoteIdx, selectQuote, lang, setLang, visits }: {
  quoteIdx: number;
  selectQuote: (idx?: number) => void;
  lang: DisplayLang;
  setLang: (lang: DisplayLang) => void;
  visits: number | null;
}) {
  const [tab, setTab] = useState<ViewTab>('today');
  const [archiveMood, setArchiveMood] = useState<DarioMood | 'all'>('all');

  const [identity, setIdentity] = useState<UserIdentity>(() => getOrCreateIdentity());
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [quoteReactions, setQuoteReactions] = useState<Partial<Record<DarioMood, number>>>({});
  const [storageMode, setStorageMode] = useState<'cloud' | 'local' | 'loading' | 'error'>('loading');

  const [shareOpen, setShareOpen] = useState(false);
  const [shareComment, setShareComment] = useState<CommentItem | undefined>(undefined);
  const [copiedToast, setCopiedToast] = useState(false);

  const currentQuote = quotes[quoteIdx] ?? quotes[0];
  const currentMoodMeta = MOOD_MAP[currentQuote.mood];

  useEffect(() => {
    let active = true;
    fetchQuoteData(currentQuote.id).then((res) => {
      if (!active) return;
      setComments(res.comments);
      setQuoteReactions(res.quoteReactions);
      setStorageMode(res.mode);
    }).catch(() => {
      if (active) setStorageMode('error');
    });
    return () => {
      active = false;
    };
  }, [currentQuote.id]);

  const topComment = useMemo(() => {
    if (comments.length === 0) return undefined;
    return [...comments].sort(
      (a, b) => getTotalReactions(b.reactions) - getTotalReactions(a.reactions),
    )[0];
  }, [comments]);

  const goToday = () => {
    selectQuote();
    setTab('today');
    window.scrollTo({ top: 0 });
  };

  const handleRandomQuote = () => {
    if (quotes.length <= 1) return;
    let next = quoteIdx;
    while (next === quoteIdx) {
      next = Math.floor(Math.random() * quotes.length);
    }
    selectQuote(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopyQuote = async () => {
    const text =
      lang === 'en'
        ? `"${currentQuote.en}" — Dario Amodei (${currentQuote.source})\n${currentQuote.url}`
        : `「${currentQuote.zh}」${lang === 'both' ? '\n' + currentQuote.en : ''}\n— Dario Amodei · ${currentQuote.source}\n${currentQuote.url}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedToast(true);
      setTimeout(() => setCopiedToast(false), 2000);
    } catch {
      window.alert('复制失败，请手动选择语录复制');
    }
  };

  const handleReactQuote = async (mood: DarioMood) => {
    try {
      setQuoteReactions(await addQuoteReaction(currentQuote.id, mood));
    } catch {
      window.alert('表态失败，请重试');
    }
  };

  const handleSubmitComment = async (content: string) => {
    const created = await postComment(currentQuote.id, identity, content);
    setComments((prev) => [created, ...prev]);
  };

  const handleReactComment = async (commentId: string, emoji: CommentEmoji) => {
    const updated = await addCommentReaction(commentId, emoji);
    setComments((prev) =>
      prev.map((c) => (c.id === commentId ? { ...c, reactions: updated } : c)),
    );
  };

  const filteredArchive = useMemo(() => {
    if (archiveMood === 'all') return quotes;
    return quotes.filter((q) => q.mood === archiveMood);
  }, [archiveMood]);

  const ready = storageMode === 'local' || storageMode === 'cloud';
  const totalQuoteVotes = getTotalReactions(quoteReactions);

  return (
    <div className="page-shell">
      {/* 仿 Anthropic 官网顶部导航 */}
      <header className="site-header">
        <div className="header-inner">
          <button
            type="button"
            className="brand-mark"
            onClick={goToday}
            aria-label="DAXUAN 首页"
          >
            <span className="brand-word">DAXUAN</span>
            <span className="brand-sub">Dario Daily</span>
          </button>

          <nav className="site-nav" aria-label="主导航">
            <button
              type="button"
              className={`nav-link ${tab === 'today' ? 'active' : ''}`}
              onClick={goToday}
            >
              Today
            </button>
            <button
              type="button"
              className={`nav-link ${tab === 'archive' ? 'active' : ''}`}
              onClick={() => setTab('archive')}
            >
              Archive
            </button>
            <button
              type="button"
              className={`nav-link ${tab === 'submit' ? 'active' : ''}`}
              onClick={() => setTab('submit')}
            >
              Submit
            </button>
          </nav>

          <div className="lang-switch" role="group" aria-label="语言显示切换">
            {(['both', 'zh', 'en'] as DisplayLang[]).map((item) => (
              <button
                key={item}
                type="button"
                className={`lang-btn ${lang === item ? 'active' : ''}`}
                onClick={() => setLang(item)}
              >
                {item === 'both' ? '双语' : item === 'zh' ? '中' : 'EN'}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="main-container">
        {visits !== null && (
          <div className="visitor-strip">
            <span className="visitor-dot" aria-hidden="true" />
            <span>已有 <strong>{visits.toLocaleString()}</strong> 人次来此精神学习</span>
          </div>
        )}
        {tab === 'today' && (
          <>
            {/* 仿 Anthropic 重大发布 Hero 卡片 */}
            <article className="hero-card">
              <div className="hero-top-row">
                <div className="hero-meta-col">
                  <p className="eyebrow">
                    SELECTED WORKS OF DARIO · {currentQuote.date}
                  </p>
                  <span className="mood-pill" style={{ backgroundColor: currentMoodMeta.bg }}>
                    {currentMoodMeta.label} · {currentMoodMeta.hint}
                  </span>
                </div>
                <div className="hero-sticker-wrap">
                  <DarioSticker mood={currentQuote.mood} size={96} />
                </div>
              </div>

              <blockquote className="quote-body">
                {lang !== 'en' && <p className="quote-zh">“{currentQuote.zh}”</p>}
                {lang !== 'zh' && (
                  <p className={`quote-en ${lang === 'en' ? 'is-primary' : ''}`}>
                    {currentQuote.en}
                  </p>
                )}
              </blockquote>

              {/* 出处 + 精神学习直链 */}
              <div className="quote-source-bar">
                <div className="source-info">
                  <span className="source-author">— Dario Amodei</span>
                  <span className="source-sep">·</span>
                  <span className="source-name">{currentQuote.source}</span>
                </div>
                <a
                  href={currentQuote.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="study-link"
                >
                  前往原文精神学习 ↗
                </a>
              </div>

              {/* 主题标签 */}
              {currentQuote.tags.length > 0 && (
                <div className="tag-row">
                  {currentQuote.tags.map((tag) => (
                    <span key={tag} className="tag-chip">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              {/* 今日达历 */}
              {currentQuote.almanac && (
                <div className="almanac-box">
                  <div className="almanac-item">
                    <span className="almanac-badge yi">宜</span>
                    <span>{currentQuote.almanac.yi}</span>
                  </div>
                  <div className="almanac-item">
                    <span className="almanac-badge ji">忌</span>
                    <span>{currentQuote.almanac.ji}</span>
                  </div>
                </div>
              )}

              {/* 官网同款操作按钮组 */}
              <div className="hero-actions">
                <button type="button" className="pill-btn primary" onClick={handleRandomQuote}>
                  换一条达选
                </button>
                <button
                  type="button"
                  className="pill-btn secondary"
                  onClick={() => {
                    setShareComment(undefined);
                    setShareOpen(true);
                  }}
                >
                  生成分享图
                </button>
                <button type="button" className="pill-btn ghost" onClick={handleCopyQuote}>
                  {copiedToast ? '已复制 ✓' : '复制语录'}
                </button>
              </div>

              {/* 全站 Dario 情绪温度计 */}
              <div className="mood-meter">
                <div className="mood-meter-head">
                  <span className="eyebrow">READER REACTIONS</span>
                  <span className="meter-total">
                    {totalQuoteVotes} 次达氏情绪表态
                  </span>
                </div>
                <div className="mood-meter-grid">
                  {MOOD_LIST.map((m) => {
                    const count = quoteReactions[m.id] ?? 0;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        className="meter-btn"
                        disabled={!ready}
                        onClick={() => handleReactQuote(m.id)}
                      >
                        <DarioSticker mood={m.id} size={34} />
                        <span className="meter-label">{m.label.replace('达', '')}</span>
                        <span className="meter-count">{count}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </article>

            {/* 社区锐评与长按 Dario 表情贴纸 */}
            {ready ? <CommentSection
              comments={comments}
              identity={identity}
              onIdentityChange={setIdentity}
              onSubmitComment={handleSubmitComment}
              onReactComment={handleReactComment}
              onShareComment={(comment) => {
                setShareComment(comment);
                setShareOpen(true);
              }}
            /> : storageMode === 'loading' ? <p>评论加载中…</p> : (
              <p role="alert">评论加载失败，<button className="text-btn" onClick={() => window.location.reload()}>刷新重试</button></p>
            )}
          </>
        )}

        {tab === 'archive' && (
          <section className="archive-section">
            <div className="section-header">
              <div>
                <p className="eyebrow">ARCHIVE · 共收录 {quotes.length} 条</p>
                <h1 className="section-title">达选语录库</h1>
              </div>
            </div>

            <div className="archive-filters">
              <button
                type="button"
                className={`filter-chip ${archiveMood === 'all' ? 'active' : ''}`}
                onClick={() => setArchiveMood('all')}
              >
                全部
              </button>
              {MOOD_LIST.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`filter-chip ${archiveMood === m.id ? 'active' : ''}`}
                  onClick={() => setArchiveMood(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="archive-grid">
              {filteredArchive.map((q) => {
                const idx = quotes.findIndex((item) => item.id === q.id);
                return (
                  <article key={q.id} className="archive-card">
                    <div className="archive-card-top">
                      <span className="eyebrow">{q.source} · {q.date}</span>
                      <DarioSticker mood={q.mood} size={40} />
                    </div>
                    {lang !== 'en' && <p className="archive-zh">“{q.zh}”</p>}
                    {lang !== 'zh' && <p className="archive-en">{q.en}</p>}
                    <div className="archive-card-foot">
                      <button
                        type="button"
                        className="text-btn"
                        onClick={() => {
                          selectQuote(idx);
                          setTab('today');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        查看锐评与贴纸 →
                      </button>
                      <a
                        href={q.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="study-link subtle"
                      >
                        原文学习 ↗
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {tab === 'submit' && (
          <section className="submit-section">
            <p className="eyebrow">CONTRIBUTE TO DAXUAN</p>
            <h1 className="section-title">投稿你的最爱达选</h1>
            <p className="submit-desc">
              欢迎提交你在《Machines of Loving Grace》、播客访谈或公开演讲里收藏的 Dario Amodei
              金句。请附带真实可访问的原始链接，方便大家一起精神学习。
            </p>
            <div className="submit-card">
              <h3>投稿包含字段</h3>
              <ul>
                <li>英文原话与中文金句翻译</li>
                <li>出处名称与原始文章/视频链接（URL）</li>
                <li>推荐匹配的 Dario 情绪标签（眼里有光 / 扶额忧虑 / 推眼镜 / 温和坚定 / 无奈摊手 / 画大饼）</li>
              </ul>
              <a
                href="https://github.com/feolhn/dario-daily/issues/new?title=%5B%E6%8A%95%E7%A8%BF%E8%BE%BE%E9%80%89%5D%20&body=%E8%8B%B1%E6%96%87%E5%8E%9F%E8%AF%9D%EF%BC%9A%0A%E4%B8%AD%E6%96%87%E7%BF%BB%E8%AF%91%EF%BC%9A%0A%E5%87%BA%E5%A4%84%E4%B8%8E%E9%93%BE%E6%8E%A5%EF%BC%9A%0A%E6%8E%A8%E8%8D%90%E8%A1%A8%E6%83%85%EF%BC%9A"
                target="_blank"
                rel="noopener noreferrer"
                className="pill-btn primary"
              >
                前往 GitHub 提交语录 ↗
              </a>
            </div>
          </section>
        )}
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div>
            <p className="footer-brand">DAXUAN · Dario Daily</p>
            <p className="footer-note">
              Unofficial fan tribute · Not affiliated with Anthropic.
            </p>
          </div>
          <p className="footer-meta">
            {{ cloud: '云端同步', local: '本地预览模式', loading: '加载中…', error: '暂时无法连接' }[storageMode]}
          </p>
        </div>
      </footer>

      {shareOpen && (
        <ShareCardModal
          quote={currentQuote}
          lang={lang}
          topComment={topComment}
          comment={shareComment}
          onClose={() => {
            setShareOpen(false);
            setShareComment(undefined);
          }}
        />
      )}
    </div>
  );
};

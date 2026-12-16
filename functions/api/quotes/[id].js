const VALID_MOODS = new Set([
  'optimistic',
  'worried',
  'geek',
  'calm',
  'shrug',
  'visionary',
]);

const VALID_EMOJIS = new Set([
  'like',
  'love',
  'laugh',
  'clap',
  'cry',
  'thinking',
]);

export async function onRequestGet({ params, env }) {
  if (!env.DB) {
    return new Response(JSON.stringify({ error: 'D1 binding DB not configured' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const quoteId = String(params.id || '').slice(0, 64);

  const { results: commentRows } = await env.DB.prepare(
    'SELECT id, quote_id, author_id, author_name, content, created_at FROM comments WHERE quote_id = ? ORDER BY created_at DESC LIMIT 100',
  )
    .bind(quoteId)
    .all();

  const { results: quoteReactionRows } = await env.DB.prepare(
    'SELECT mood, count FROM quote_reactions WHERE quote_id = ?',
  )
    .bind(quoteId)
    .all();

  const quoteReactions = {};
  for (const row of quoteReactionRows) {
    if (VALID_MOODS.has(row.mood)) {
      quoteReactions[row.mood] = row.count;
    }
  }

  const reactionMap = new Map();
  if (commentRows.length > 0) {
    const placeholders = commentRows.map(() => '?').join(',');
    const { results: cReactionRows } = await env.DB.prepare(
      `SELECT comment_id, mood, count FROM comment_reactions WHERE comment_id IN (${placeholders})`,
    )
      .bind(...commentRows.map((c) => c.id))
      .all();

    for (const row of cReactionRows) {
      if (!VALID_EMOJIS.has(row.mood)) continue;
      const cur = reactionMap.get(row.comment_id) || {};
      cur[row.mood] = row.count;
      reactionMap.set(row.comment_id, cur);
    }
  }

  const comments = commentRows.map((row) => ({
    id: row.id,
    quoteId: row.quote_id,
    authorId: row.author_id,
    authorName: row.author_name,
    content: row.content,
    createdAt: row.created_at,
    reactions: reactionMap.get(row.id) || {},
  }));

  return new Response(JSON.stringify({ comments, quoteReactions }), {
    headers: { 'Content-Type': 'application/json' },
  });
}

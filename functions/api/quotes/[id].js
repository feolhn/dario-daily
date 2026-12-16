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
    `WITH recent AS (
       SELECT id FROM comments WHERE quote_id = ?1 ORDER BY created_at DESC LIMIT 100
     ), hot AS (
       SELECT c.id FROM comments c LEFT JOIN comment_reactions r ON r.comment_id = c.id
       WHERE c.quote_id = ?1 GROUP BY c.id
       ORDER BY SUM(r.count) DESC, c.created_at DESC LIMIT 100
     )
     SELECT c.*, (SELECT json_group_object(mood, count) FROM comment_reactions WHERE comment_id = c.id) AS reactions
     FROM comments c WHERE id IN (SELECT id FROM recent UNION SELECT id FROM hot)
     ORDER BY created_at DESC`,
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

  const comments = commentRows.map((row) => ({
    id: row.id,
    quoteId: row.quote_id,
    authorName: row.author_id.startsWith('v2:') ? row.author_name : row.author_name + '（旧版）',
    content: row.content,
    createdAt: row.created_at,
    reactions: Object.fromEntries(Object.entries(JSON.parse(row.reactions)).filter(([key]) => VALID_EMOJIS.has(key))),
  }));

  return new Response(JSON.stringify({ comments, quoteReactions }), {
    headers: { 'Content-Type': 'application/json' },
  });
}

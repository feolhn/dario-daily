const VALID_MOODS = new Set([
  'optimistic',
  'worried',
  'geek',
  'calm',
  'shrug',
  'visionary',
]);

export async function onRequestPost({ params, request, env }) {
  if (!env.DB) {
    return new Response(JSON.stringify({ error: 'D1 binding DB not configured' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const commentId = String(params.id || '').slice(0, 64);
  const body = await request.json().catch(() => ({}));
  const mood = String(body.mood || '');

  if (!VALID_MOODS.has(mood)) {
    return new Response(JSON.stringify({ error: 'Invalid mood' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  await env.DB.prepare(
    'INSERT INTO comment_reactions (comment_id, mood, count) VALUES (?, ?, 1) ON CONFLICT(comment_id, mood) DO UPDATE SET count = count + 1',
  )
    .bind(commentId, mood)
    .run();

  const { results } = await env.DB.prepare(
    'SELECT mood, count FROM comment_reactions WHERE comment_id = ?',
  )
    .bind(commentId)
    .all();

  const reactions = {};
  for (const row of results) {
    reactions[row.mood] = row.count;
  }

  return new Response(JSON.stringify({ reactions }), {
    headers: { 'Content-Type': 'application/json' },
  });
}

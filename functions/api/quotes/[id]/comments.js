export async function onRequestPost({ params, request, env }) {
  if (!env.DB) {
    return new Response(JSON.stringify({ error: 'D1 binding DB not configured' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const quoteId = String(params.id || '').slice(0, 64);
  const body = await request.json().catch(() => ({}));
  const content = String(body.content || '').trim().slice(0, 280);
  const authorId = String(body.authorId || 'anon').trim().slice(0, 40);
  const authorName = String(body.authorName || '野生达粉').trim().slice(0, 24);

  if (!content) {
    return new Response(JSON.stringify({ error: 'Comment cannot be empty' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const id = `c-${crypto.randomUUID().slice(0, 12)}`;
  const createdAt = new Date().toISOString();

  await env.DB.prepare(
    'INSERT INTO comments (id, quote_id, author_id, author_name, content, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(id, quoteId, authorId, authorName, content, createdAt)
    .run();

  return new Response(
    JSON.stringify({
      id,
      quoteId,
      authorId,
      authorName,
      content,
      createdAt,
      reactions: {},
    }),
    {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    },
  );
}

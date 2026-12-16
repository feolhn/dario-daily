import { claimName } from '../../identity.js';

export async function onRequestPost({ params, request, env }) {
  if (!env.DB) {
    return new Response(JSON.stringify({ error: 'D1 binding DB not configured' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const quoteId = String(params.id || '').slice(0, 64);
  const body = await request.json().catch(() => ({}));
  const content = String(body?.content || '').trim().slice(0, 280);
  if (!content) {
    return new Response(JSON.stringify({ error: 'Comment cannot be empty' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const claim = await claimName(env.DB, body);
  if (claim instanceof Response) return claim;
  const authorName = claim.name;
  const authorId = 'v2:' + claim.owner;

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

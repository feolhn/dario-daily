export async function onRequestGet({ env }) {
  if (!env.DB) {
    return Response.json({ error: 'D1 binding DB not configured' }, { status: 503 });
  }
  await env.DB.prepare(
    'CREATE TABLE IF NOT EXISTS site_stats (key TEXT PRIMARY KEY, count INTEGER NOT NULL DEFAULT 0)',
  ).run();
  const row = await env.DB.prepare("SELECT count FROM site_stats WHERE key = 'visits'").first();
  return Response.json({ visits: row?.count ?? 0 });
}

export async function onRequestPost({ env }) {
  if (!env.DB) {
    return Response.json({ error: 'D1 binding DB not configured' }, { status: 503 });
  }
  await env.DB.prepare(
    'CREATE TABLE IF NOT EXISTS site_stats (key TEXT PRIMARY KEY, count INTEGER NOT NULL DEFAULT 0)',
  ).run();
  await env.DB.prepare(
    "INSERT INTO site_stats (key, count) VALUES ('visits', 1) ON CONFLICT(key) DO UPDATE SET count = count + 1",
  ).run();
  const row = await env.DB.prepare("SELECT count FROM site_stats WHERE key = 'visits'").first();
  return Response.json({ visits: row?.count ?? 1 });
}

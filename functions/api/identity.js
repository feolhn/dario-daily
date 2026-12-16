// Only the digest is stored. A public comment never contains the recovery key.
export async function claimName(db, body, restore = false) {
  const secret = body?.secret;
  const name = String(body?.name ?? '').normalize('NFKC').replace(/\p{Cf}/gu, '').trim();
  const key = name.toLowerCase().replace(/\s/gu, '');
  if (typeof secret !== 'string' || !/^[a-f0-9]{32}$/.test(secret) ||
      !key || name.length > 24 || /\p{Cc}/u.test(name)) {
    return Response.json({ error: '请检查花名和新版身份口令' }, { status: 400 });
  }
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  const owner = btoa(String.fromCharCode(...new Uint8Array(digest)));
  await db.prepare('CREATE TABLE IF NOT EXISTS nicknames (key TEXT PRIMARY KEY, owner TEXT NOT NULL)').run();
  if (!restore) {
    await db.prepare('INSERT OR IGNORE INTO nicknames (key, owner) VALUES (?, ?)').bind(key, owner).run();
  }
  const row = await db.prepare('SELECT owner FROM nicknames WHERE key = ?').bind(key).first();
  if (row?.owner !== owner) {
    return Response.json({ error: restore ? '口令无效或花名尚未登记' : '花名已被使用，请换一个或恢复身份' }, { status: 409 });
  }
  return { name, owner };
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) {
    return Response.json({ error: 'D1 binding DB not configured' }, { status: 503 });
  }
  const body = await request.json().catch(() => null);
  const result = await claimName(env.DB, body, body?.restore === true);
  return result instanceof Response ? result : Response.json({ name: result.name });
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { onRequestPost as register } from '../functions/api/identity.js';
import { onRequestPost as post } from '../functions/api/quotes/[id]/comments.js';
import { onRequestGet as list } from '../functions/api/quotes/[id].js';
import { onRequestGet as getStats, onRequestPost as hitStats } from '../functions/api/stats.js';

// Exercise the actual SQL with a minimal D1 adapter.
const db = new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
const env = { DB: { prepare(sql) {
  const stmt = db.prepare(sql);
  return {
    first: () => stmt.get(),
    run: () => stmt.run(),
    bind: (...args) => ({
      first: () => stmt.get(...args),
      run: () => stmt.run(...args),
      all: () => ({ results: stmt.all(...args) }),
    }),
  };
} } };
const context = { env, params: { id: 'q001' } };
const send = (handler, body) => handler({ ...context, request: { json: async () => body } });

test('only the owner can reuse or restore a name, including direct comment posts', async () => {
  const user = { secret: 'a'.repeat(32), name: '达粉A', content: 'hello' };
  const other = { ...user, secret: 'b'.repeat(32), name: '达 粉ａ' };
  assert.equal((await send(register, { ...user, restore: true })).status, 409);
  assert.equal((await send(post, user)).status, 201);
  assert.equal((await send(register, other)).status, 409);
  assert.equal((await send(post, other)).status, 409);
  assert.equal((await send(register, { ...user, restore: true })).status, 200);
  const { comments } = await (await list(context)).json();
  assert.equal(comments.length, 1);
  assert.equal(comments[0].authorName, user.name);
  assert.ok(!('authorId' in comments[0]));
  assert.ok(!JSON.stringify(comments).includes(user.secret));
});

test('older popular comments survive 101 newer comments', async () => {
  const insert = db.prepare("INSERT INTO comments VALUES (?, 'q001', 'old', 'fan', 'test', ?)");
  for (let i = 0; i < 102; i++) insert.run(String(i), String(i).padStart(3, '0'));
  db.exec("INSERT INTO comment_reactions VALUES ('0', 'like', 99)");
  const { comments } = await (await list(context)).json();
  assert.equal(comments.find(c => c.id === '0').reactions.like, 99);
  assert.equal(new Set(comments.map(c => c.id)).size, comments.length);
});

test('site visit counter increments and reads back', async () => {
  assert.equal((await (await getStats({ env })).json()).visits, 0);
  assert.equal((await (await hitStats({ env })).json()).visits, 1);
  assert.equal((await (await hitStats({ env })).json()).visits, 2);
  assert.equal((await (await getStats({ env })).json()).visits, 2);
});

test('missing Pages DB binding returns 503 for comments, names and visits', async () => {
  for (const handler of [list, post, register, getStats, hitStats]) {
    assert.equal((await handler({ env: {} })).status, 503);
  }
});

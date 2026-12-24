// The play counts in app/cozy.js: what is counted, when it is sent, and that "off" means off.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code = fs.readFileSync(new URL('../app/cozy.js', import.meta.url), 'utf8');

function open({ saved = {}, game = 'pour', native = true, online = true, reply = async () => ({ ok: true, status: 204 }) } = {}) {
  const sent = [], timers = [];
  const w = {
    COZY_GAME: game,
    COZY_CONFIG: { appVersion: '1.1', freeLevels: 20, games: [{ id: 'pour' }], counts: { url: 'https://db.test', key: 'k' } },
    localStorage: { getItem: (k) => (k in saved ? saved[k] : null), setItem: (k, v) => { saved[k] = String(v); } },
    navigator: { onLine: online }, document: { addEventListener() {}, hidden: false }, location: { search: '', href: '' },
    history: {}, URLSearchParams, Date, setTimeout: (f) => timers.push(f),
    fetch: async (url, o) => { sent.push({ url, rows: JSON.parse(o.body).counts, headers: o.headers }); return reply(); },
  };
  if (native) w.Capacitor = { isNativePlatform: () => true, Plugins: {} };
  w.window = w;
  vm.runInNewContext(code, w);
  const settle = async () => { timers.splice(0).forEach((f) => f()); await new Promise((r) => setImmediate(r)); };
  const waiting = () => JSON.parse(saved['cozy.counts.waiting'] || '{}');
  return { Cozy: w.Cozy, saved, sent, settle, waiting, total: () => Object.values(waiting()).reduce((a, b) => a + b, 0) };
}
const YES = () => ({ 'cozy.counts.on': 'true' });

test('nothing is sent until the note is answered, then what was waiting goes', async () => {
  const a = open();
  a.Cozy.gate(1, 'challenge');
  await a.settle();
  assert.equal(a.sent.length, 0);
  assert.equal(a.Cozy.counts.isOn(), true);
  assert.equal(a.Cozy.counts.asked(), false);
  a.Cozy.counts.set(true);
  await a.settle();
  assert.deepEqual(a.sent[0].rows.map((r) => r.what), ['open', 'play']);
  assert.equal(a.total(), 0);
});

test('off means off: nothing counted, and anything waiting is deleted', async () => {
  const a = open();
  assert.equal(a.total(), 1);
  a.Cozy.counts.set(false);
  a.Cozy.gate(1, 'zen');
  a.Cozy.levelDone(1, { mode: 'zen' });
  await a.settle();
  assert.equal(a.total(), 0);
  assert.equal(a.sent.length, 0);
});

test('a finished level sends only the game, mode, level, day and version', async () => {
  const a = open({ saved: YES() });
  a.Cozy.levelDone(7, { mode: 'challenge', tier: 'hard' });
  a.Cozy.levelDone(3, { mode: 'practice', tier: 'hard' });
  a.Cozy.levelDone(0, { mode: 'daily' });
  await a.settle();
  const done = a.sent[0].rows.filter((r) => r.what === 'done').map(({ day, ...r }) => (assert.match(day, /^\d{4}-\d\d-\d\d$/), r));
  assert.deepEqual(done, [
    { version: '1.1', game: 'pour', what: 'done', mode: 'challenge', tier: '', level: 7, n: 1 },
    { version: '1.1', game: 'pour', what: 'done', mode: 'practice', tier: 'hard', level: 0, n: 1 },
    { version: '1.1', game: 'pour', what: 'done', mode: 'daily', tier: '', level: 0, n: 1 },
  ]);
  assert.equal(a.Cozy.progress('pour').level, 7); // the home screen tiles still work, and daily doesn't change them
});

test('coming back from the menu is not a new start, but another mode is', () => {
  const a = open({ saved: YES() });
  for (const m of ['challenge', 'challenge', 'daily', 'challenge']) a.Cozy.gate(2, m);
  const plays = Object.entries(a.waiting()).filter(([k]) => k.includes('|play|')).reduce((n, [, v]) => n + v, 0);
  assert.equal(plays, 3);
});

test('a locked level is not a start', () => {
  const a = open({ saved: YES() });
  assert.equal(a.Cozy.gate(21, 'challenge'), false);
  assert.ok(!Object.keys(a.waiting()).some((k) => k.includes('|play|')));
});

test('no connection, or a database that is down: counts wait and go later, once', async () => {
  const saved = YES();
  const a = open({ saved, online: false });
  await a.settle();
  assert.equal(a.sent.length, 0);
  const b = open({ saved, reply: async () => { throw new Error('offline'); } });
  await b.settle();
  assert.equal(b.total(), 2);
  const c = open({ saved, reply: async () => ({ ok: false, status: 404 }) }); // the table isn't set up yet
  await c.settle();
  assert.equal(c.total(), 3);
  const d = open({ saved });
  await d.settle();
  assert.equal(d.sent[0].rows[0].n, 4);
  assert.equal(d.total(), 0);
});

test('counts the database will never accept are let go', async () => {
  const a = open({ saved: YES(), reply: async () => ({ ok: false, status: 400 }) });
  await a.settle();
  assert.equal(a.total(), 0);
});

test('nothing is counted in a browser', async () => {
  const a = open({ native: false, saved: YES() });
  a.Cozy.gate(1, 'challenge');
  await a.settle();
  assert.equal(a.total(), 0);
  assert.equal(a.sent.length, 0);
  assert.equal(a.Cozy.counts.available, false);
});

// Game Center (app/gamecenter.js): what is sent, when, and that nothing happens until the player asks.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const { games } = JSON.parse(read('games.json'));
const gc = JSON.parse(read('game-center.json'));
const code = read('app/cozy.js') + '\n' + read('app/gamecenter.js');
const ID = gc.idPrefix;

function open({ saved = {}, game = null, platform = 'ios', signedIn = false, now = '2026-12-28T12:00:00Z' } = {}) {
  const calls = [], reports = [], heard = {};
  const apple = { signedIn };
  const GameCenter = {
    connect: async () => { calls.push('connect'); return { signedIn: apple.signedIn }; },
    report: async (r) => { calls.push('report'); reports.push(r); },
    show: async ({ list }) => { calls.push(`show ${list}`); },
    addListener: (n, f) => { heard[n] = f; },
  };
  class Clock extends Date { constructor(...a) { super(...(a.length ? a : [Date.parse(now)])); } }
  const w = {
    COZY_GAME: game, COZY_CONFIG: { freeLevels: 20, games, gameCenter: gc },
    Capacitor: { isNativePlatform: () => true, getPlatform: () => platform, Plugins: platform === 'ios' ? { GameCenter } : {}, registerPlugin: () => ({}) },
    localStorage: { getItem: (k) => (k in saved ? saved[k] : null), setItem: (k, v) => { saved[k] = String(v); } },
    navigator: {}, document: { hidden: false, addEventListener() {} }, location: { search: '', href: '' },
    history: {}, URLSearchParams, Date: Clock, setTimeout: (f) => setImmediate(f),
  };
  w.window = w;
  vm.runInNewContext(code, w);
  const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)); };
  const plain = () => JSON.parse(JSON.stringify(w.Cozy.gameCenter.report()));
  const percent = (id) => (plain().achievements.find((a) => a.id === ID + id) || { percent: 0 }).percent;
  const score = (id) => (plain().scores.find((s) => s.id === ID + id) || {}).score;
  return { Cozy: w.Cozy, saved, calls, reports, heard, apple, settle, percent, score };
}
const J = JSON.stringify;
const days = (from, n) => Array.from({ length: n }, (_, i) => new Date(Date.parse(`${from}T00:00:00Z`) + i * 86400000).toISOString().slice(0, 10));

test("the list fits Apple's limits and matches what was agreed", () => {
  assert.equal(gc.achievements.length, 22);
  assert.equal(gc.achievements.reduce((n, a) => n + a.points, 0), 460);
  assert.equal(gc.leaderboards.length, 4);
  const ids = [...gc.achievements, ...gc.leaderboards].map((x) => ID + x.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[A-Za-z0-9._]{1,100}$/);
  for (const a of gc.achievements) assert.ok(a.points <= 100 && a.name && a.before && a.after);
  for (const g of games) assert.ok(g.perfectRuns.length && g.dailyDone);
});

test('nothing happens until the player taps the button, whatever they finish', async () => {
  const a = open({ game: 'pour' });
  a.Cozy.levelDone(3, { mode: 'challenge' });
  await a.settle();
  assert.deepEqual(a.calls, []);
});

test('tapping the button signs in, sends earlier progress without banners, then opens it', async () => {
  const a = open({ saved: { 'cozy.progress': J({ untangle: { level: 37 } }) } });
  await a.Cozy.gameCenter.open();
  assert.deepEqual(a.calls, ['connect']);
  a.heard.change({ signedIn: true });
  await a.settle();
  assert.deepEqual(a.calls, ['connect', 'report', 'show achievements']);
  assert.equal(a.reports[0].banner, false);
  assert.equal(a.Cozy.gameCenter.isOn(), true);
  a.apple.signedIn = true;
  await a.Cozy.gameCenter.open('leaderboards');
  assert.equal(a.calls.at(-1), 'show leaderboards');
});

test('saying no: a note, and it never connects by itself', async () => {
  const saved = {};
  const a = open({ saved });
  let told = 0;
  a.Cozy.gameCenter.onDeclined = () => told++;
  await a.Cozy.gameCenter.open();
  a.heard.change({ signedIn: false, declined: true });
  assert.equal(told, 1);
  const b = open({ saved });
  await b.settle();
  assert.deepEqual(b.calls, []);
});

test('connected before: connects at launch, and signing out in Settings stops that', async () => {
  const saved = { 'cozy.gc.on': 'true' };
  const a = open({ saved, signedIn: true });
  await a.settle();
  assert.deepEqual(a.calls, ['connect', 'report']);
  const b = open({ saved });
  await b.settle();
  let told = 0;
  b.Cozy.gameCenter.onDeclined = () => told++;
  b.heard.change({ signedIn: false, declined: false }); // no connection, say: try again next time
  assert.equal(b.Cozy.gameCenter.isOn(), true);
  b.heard.change({ signedIn: false, declined: true });
  assert.equal(b.Cozy.gameCenter.isOn(), false);
  assert.equal(told, 0); // they didn't ask, so nothing is said
});

test('levels: partial progress, whole achievements, and the Untangle leaderboard', () => {
  const a = open({ saved: { 'cozy.progress': J({ untangle: { level: 37 }, pour: { level: 120 } }) } });
  assert.equal(a.percent('untangle_20'), 100);
  assert.equal(a.percent('untangle_100'), 37);
  assert.equal(a.percent('pour_100'), 100);
  assert.equal(a.percent('kindred_20'), 0);
  assert.equal(a.percent('first_light'), 100);
  assert.equal(a.percent('around_the_hill'), 40);
  assert.equal(a.score('untangle_level'), 37);
  assert.equal(open().score('untangle_level'), undefined);
});

test('any mode counts as playing a game', async () => {
  const a = open({ game: 'sandfall' });
  a.Cozy.levelDone(0, { mode: 'practice', tier: 'easy' });
  assert.equal(a.percent('around_the_hill'), 20);
});

test('streak: across all the games, the longest one, and future dates ignored', () => {
  const a = open({ saved: {
    'untangle.daily.v1.completed': J(days('2026-12-01', 4)),
    'sandfall.daily.completed': J(days('2026-12-05', 3)),
    'kindred.daily.v1.completed': J(['2026-12-20', '2027-01-05', 'junk']),
  } });
  assert.equal(a.score('daily_streak'), 7);
  assert.equal(a.percent('a_quiet_week'), 100);
  assert.equal(a.percent('a_quiet_month'), 23);
});

test('full basket needs all five dailies from the same day', () => {
  const saved = Object.fromEntries(games.map((g, i) => [g.dailyDone, J(i ? ['2026-12-10'] : ['2026-12-11'])]));
  assert.equal(open({ saved }).percent('full_basket'), 80);
  saved[games[0].dailyDone] = J(['2026-12-10', '2026-12-11']);
  assert.equal(open({ saved }).percent('full_basket'), 100);
});

test('Perfects in a row are read the way each game saves them', () => {
  const at = (game, i, v) => ({ [games.find((g) => g.id === game).perfectRuns[i]]: J(v) });
  assert.equal(open({ saved: at('untangle', 0, { streak: 0, bestStreak: 3 }) }).percent('untangle_perfect'), 100);
  assert.equal(open({ saved: at('pour', 2, { streak: 2, best: 2 }) }).percent('pour_perfect'), 66);
  assert.equal(open({ saved: at('kindred', 0, 'junk') }).percent('kindred_perfect'), 0);
});

test('daily boards: the best score today, not ranked with help, and never a late puzzle', async () => {
  const saved = { 'cozy.gc.on': 'true' };
  const a = open({ game: 'pour', saved, signedIn: true });
  await a.settle();
  a.Cozy.levelDone(0, { mode: 'daily', day: '2026-12-28', score: 31 });
  await a.settle();
  assert.equal(a.score('pour_daily'), 31);
  assert.equal(a.reports.at(-1).banner, true);
  a.Cozy.levelDone(0, { mode: 'daily', day: '2026-12-28', score: null });
  a.Cozy.levelDone(0, { mode: 'daily', day: '2026-12-27', score: 5 });
  a.Cozy.levelDone(0, { mode: 'daily', day: '2026-12-28', score: 40 });
  await a.settle();
  assert.equal(a.score('pour_daily'), 31);
  assert.equal(open({ saved, now: '2026-12-29T00:00:01Z' }).score('pour_daily'), undefined); // the next day's board
});

test('a daily without a board, or an older game version with no score, sends none', async () => {
  const a = open({ game: 'untangle' });
  a.Cozy.levelDone(0, { mode: 'daily', day: '2026-12-28', score: 9 });
  const b = open({ game: 'kindred' });
  b.Cozy.levelDone(0, { mode: 'daily' });
  await a.settle(); await b.settle();
  assert.equal(a.saved['cozy.gc.daily'], undefined);
  assert.equal(b.saved['cozy.gc.daily'], undefined);
});

test('not on Android', async () => {
  const a = open({ platform: 'android', saved: { 'cozy.gc.on': 'true' } });
  a.Cozy.levelDone(1, { mode: 'challenge' });
  await a.settle();
  assert.equal(a.Cozy.gameCenter.available, false);
  assert.deepEqual(a.calls, []);
});

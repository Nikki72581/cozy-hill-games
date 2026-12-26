// Daily reminders (app/reminders.js): when they are planned, when they aren't, and what a tap opens.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const { games } = JSON.parse(read('games.json'));
const code = read('app/cozy.js') + '\n' + read('app/reminders.js');

function open({ saved = {}, game = null, native = true, permission = 'granted', now = '2026-12-28T12:00:00Z', platform = 'ios' } = {}) {
  const pending = new Map(), calls = [], heard = {}, page = {};
  const LN = {
    checkPermissions: async () => ({ display: permission }),
    requestPermissions: async () => { calls.push('ask'); return { display: permission }; },
    schedule: async ({ notifications }) => { calls.push('schedule'); notifications.forEach((n) => pending.set(n.id, n)); },
    cancel: async ({ notifications }) => { calls.push('cancel'); notifications.forEach((n) => pending.delete(n.id)); },
    removeDeliveredNotificationsById: async () => { calls.push('tidy'); },
    createChannel: async (c) => { calls.push(`channel ${c.id}`); },
    addListener: (name, f) => { heard[name] = f; },
  };
  class Clock extends Date { constructor(...a) { super(...(a.length ? a : [Clock.at])); } static at = Date.parse(now); static now() { return Clock.at; } }
  const w = {
    COZY_GAME: game, COZY_CONFIG: { freeLevels: 20, games },
    // Like a browser's: the saved keys can be listed
    localStorage: new Proxy({}, { get: (_, p) => ({ getItem: (k) => (k in saved ? saved[k] : null), setItem: (k, v) => { saved[k] = String(v); } })[p], ownKeys: () => Object.keys(saved), getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) }),
    navigator: {}, document: { hidden: false, addEventListener: (n, f) => { page[n] = f; } }, location: { search: '', href: '' },
    history: {}, URLSearchParams, Date: Clock, setTimeout: (f) => setImmediate(f),
  };
  if (native) w.Capacitor = { isNativePlatform: () => true, getPlatform: () => platform, Plugins: { LocalNotifications: LN } };
  w.window = w;
  vm.runInNewContext(code, w);
  const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)); };
  const times = () => [...pending.values()].map((n) => n.schedule.at.toISOString()).sort();
  return { w, R: w.Cozy.reminders, Cozy: w.Cozy, saved, pending, calls, heard, page, settle, times, Clock };
}
const ON = (extra = {}) => ({ 'cozy.reminders.on': 'true', ...extra });
const inZone = async (zone, f) => { const was = process.env.TZ; process.env.TZ = zone; try { await f(); } finally { if (was === undefined) delete process.env.TZ; else process.env.TZ = was; } };
const NY = (f) => () => inZone('America/New_York', f);

test('off to start with: nothing is asked or scheduled', NY(async () => {
  const a = open();
  await a.settle();
  assert.deepEqual(a.calls, []);
  assert.equal(a.R.isOn(), false);
}));

test('seven days, then one last note a week later', NY(async () => {
  const a = open({ saved: ON() }); // 7 AM in New York
  await a.settle();
  assert.deepEqual(a.times(), ['12-28', '12-29', '12-30', '12-31', '01-01', '01-02', '01-03', '01-11'].map((d) => `${d < '12' ? 2027 : 2026}-${d}T14:00:00.000Z`));
  const last = [...a.pending.values()].at(-1);
  assert.match(last.body, /stop reminding/);
  assert.equal(new Set(a.pending.keys()).size, 8);
}));

test("today's time already gone: starts tomorrow", NY(async () => {
  const a = open({ saved: ON(), now: '2026-12-28T15:00:00Z' });
  await a.settle();
  assert.equal(a.times()[0], '2026-12-29T14:00:00.000Z');
  assert.equal(a.pending.size, 8);
}));

test("finishing any game's daily drops the reminder for that puzzle", NY(async () => {
  const a = open({ saved: ON(), game: 'pour' });
  await a.settle();
  assert.equal(a.times()[0], '2026-12-28T14:00:00.000Z');
  a.saved['pour.daily.v1.completed'] = '["2026-12-28"]';
  a.Cozy.levelDone(0, { mode: 'daily' });
  await a.settle();
  assert.equal(a.times()[0], '2026-12-29T14:00:00.000Z');
}));

test('an evening reminder in New York is about the new puzzle, which arrives at 7 PM', NY(async () => {
  const evening = { 'cozy.reminders.time': '"20:00"' };
  const afternoon = open({ saved: ON({ ...evening, 'untangle.daily.v1.completed': '["2026-12-28"]' }) });
  await afternoon.settle();
  assert.equal(afternoon.times()[0], '2026-12-29T01:00:00.000Z'); // 8 PM on the 28th: the 29th's puzzle isn't done
  const early = open({ saved: ON({ ...evening, 'untangle.daily.v1.completed': '["2026-12-28","2026-12-29"]' }), now: '2026-12-29T00:30:00Z' });
  await early.settle();
  assert.equal(early.times()[0], '2026-12-30T01:00:00.000Z'); // did the new one at 7:30 PM: none tonight
}));

test('ahead of UTC, a morning reminder is about the puzzle still current there', () => inZone('Asia/Tokyo', async () => {
  // 7 AM on the 29th in Tokyo is still the 28th's puzzle
  const a = open({ saved: ON({ 'cozy.reminders.time': '"07:00"', 'untangle.daily.v1.completed': '["2026-12-28"]' }), now: '2026-12-28T12:00:00Z' });
  await a.settle();
  assert.equal(a.times()[0], '2026-12-29T22:00:00.000Z');
}));

test('when the clocks change, no puzzle gets two reminders and the time stays the same', NY(async () => {
  const a = open({ saved: ON({ 'cozy.reminders.time': '"19:30"' }), now: '2027-03-12T15:00:00Z' });
  await a.settle();
  const days = a.times().map((t) => t.slice(0, 10));
  assert.equal(new Set(days).size, days.length);
  for (const n of a.pending.values()) assert.equal(`${n.schedule.at.getHours()}:${n.schedule.at.getMinutes()}`, '19:30');
}));

test('planning again replaces, and never piles up', NY(async () => {
  const a = open({ saved: ON() });
  await a.settle();
  a.Clock.at += 2 * 86400000;
  a.page.visibilitychange();
  await a.settle();
  assert.equal(a.pending.size, 8);
  assert.equal(a.times()[0], '2026-12-30T14:00:00.000Z');
}));

test('leads with Untangle, or the daily they finish most, and a tap opens it', NY(async () => {
  const a = open({ saved: ON() });
  await a.settle();
  assert.equal([...a.pending.values()][0].extra.game, 'untangle');
  const b = open({ saved: ON({ 'untangle.daily.v1.completed': '["2026-12-20"]', 'sandfall.daily.completed': '["2026-12-20","2026-12-21"]' }) });
  await b.settle();
  const n = [...b.pending.values()][0];
  assert.equal(n.title, "Today's Sandfall is ready");
  b.heard.localNotificationActionPerformed({ actionId: 'tap', notification: n });
  assert.equal(b.w.location.href, './games/sandfall/index.html?mode=daily');
  const c = open({ game: 'pour' });
  c.heard.localNotificationActionPerformed({ actionId: 'tap', notification: n });
  assert.equal(c.w.location.href, '../../games/sandfall/index.html?mode=daily');
  const d = open();
  d.heard.localNotificationActionPerformed({ actionId: 'dismiss', notification: n });
  assert.equal(d.w.location.href, '');
}));

test('turning them on asks the phone; a no leaves them off and schedules nothing', NY(async () => {
  const yes = open({ platform: 'android' });
  assert.equal(await yes.R.set(true), true);
  assert.equal(yes.pending.size, 8);
  assert.ok(yes.calls.includes('channel daily'));
  for (const n of yes.pending.values()) assert.equal(n.isExactNotification, false);
  const no = open({ permission: 'denied' });
  assert.equal(await no.R.set(true), false);
  assert.equal(no.R.isOn(), false);
  assert.equal(no.pending.size, 0);
}));

test('off clears everything, and a new time moves everything', NY(async () => {
  const a = open({ saved: ON() });
  await a.settle();
  await a.R.setTime('18:15');
  assert.equal(a.times()[0], '2026-12-28T23:15:00.000Z');
  await a.R.setTime('nonsense');
  assert.equal(a.R.time(), '18:15');
  await a.R.set(false);
  assert.equal(a.pending.size, 0);
  a.page.visibilitychange();
  await a.settle();
  assert.equal(a.pending.size, 0);
}));

test('the offer: only after a finished daily, and never again once answered', () => {
  assert.equal(open().R.shouldOffer(), false);
  const saved = { 'kindred.daily.v1.completed': '["2026-12-27"]' };
  const a = open({ saved });
  assert.equal(a.R.shouldOffer(), true);
  a.R.answered();
  assert.equal(open({ saved }).R.shouldOffer(), false);
});

test('never mentions the unlock or a price', NY(async () => {
  const a = open({ saved: ON() });
  await a.settle();
  for (const n of a.pending.values()) assert.doesNotMatch(n.title + n.body, /unlock|\$|buy|price/i);
}));

// ---------- Suggesting a game ----------
const SUGGEST = { 'cozy.suggest.on': 'true' };
const idea = (a) => a.pending.get(6410);
const day = (a, n) => { a.Clock.at += n * 86400000; a.page.visibilitychange(); return a.settle(); };

test('suggestions: the first comes a few days after saying yes, for the first game never opened', NY(async () => {
  const a = open({ saved: { 'untangle.level': '4' } });
  assert.equal(await a.R.setSuggesting(true), true);
  assert.equal(a.pending.size, 1); // the daily reminder is a separate yes
  assert.equal(idea(a).title, "Haven't met Spheresweeper yet?");
  assert.equal(idea(a).schedule.at.toISOString(), '2026-12-31T14:00:00.000Z');
  a.heard.localNotificationActionPerformed({ actionId: 'tap', notification: idea(a) });
  assert.equal(a.w.location.href, './games/spheresweeper/index.html');
}));

test('suggestions: opening the app does not keep putting it off', NY(async () => {
  const a = open({ saved: { ...SUGGEST, 'untangle.level': '4' } });
  await a.settle();
  await day(a, 1); await day(a, 1);
  assert.equal(idea(a).schedule.at.toISOString(), '2026-12-31T14:00:00.000Z');
}));

test('suggestions: a week apart, each game once, then none', NY(async () => {
  const a = open({ saved: { ...SUGGEST, 'untangle.level': '4', 'kindred.level': '2' } });
  await a.settle();
  const seen = [];
  for (let i = 0; i < 60; i++) {
    const n = idea(a), at = n && n.schedule.at.getTime();
    await day(a, 1);
    if (at && at <= a.Clock.at) seen.push([n.extra.game, at]);
  }
  assert.deepEqual(seen.map(([g]) => g), ['spheresweeper', 'sandfall', 'pour']);
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i][1] - seen[i - 1][1] >= 7 * 86400000 - 3600000);
  assert.equal(idea(a), undefined);
}));

test('suggestions: takes the place of that day\'s daily reminder, so never two in a day', NY(async () => {
  const a = open({ saved: ON({ ...SUGGEST, 'untangle.level': '4' }) });
  await a.settle();
  const days = a.times().map((t) => t.slice(0, 10));
  assert.equal(new Set(days).size, days.length);
  assert.equal(a.times().filter((t) => t.startsWith('2026-12-31')).length, 1);
  assert.equal(idea(a).schedule.at.toISOString().slice(0, 10), '2026-12-31');
}));

test('suggestions: opening the game first drops it, and moves on to the next', NY(async () => {
  const a = open({ saved: { ...SUGGEST, 'untangle.level': '4' } });
  await a.settle();
  open({ saved: a.saved, game: 'spheresweeper' }); // opened, nothing played
  await day(a, 0);
  assert.equal(idea(a).extra.game, 'sandfall');
}));

test('suggestions: someone who stops coming gets one, not a stream', NY(async () => {
  const a = open({ saved: { ...SUGGEST, 'untangle.level': '4' } });
  await a.settle();
  assert.equal([...a.pending.values()].filter((n) => n.title.startsWith("Haven't met")).length, 1);
  await day(a, 90); // back after three months: the next is later, not at once
  assert.ok(idea(a).schedule.at.getTime() > a.Clock.at);
  assert.equal(idea(a).extra.game, 'sandfall');
}));

test('suggestions: each switch works alone, and off means off', NY(async () => {
  const a = open({ saved: ON({ ...SUGGEST, 'untangle.level': '4' }), platform: 'android' });
  await a.settle();
  await a.R.set(false);
  assert.deepEqual([...a.pending.keys()], [6410]);
  await a.R.setTime('18:00');
  assert.equal(idea(a).schedule.at.getHours(), 18);
  await a.R.setSuggesting(false);
  assert.equal(a.pending.size, 0);
  await a.R.set(true);
  assert.equal(idea(a), undefined);
}));

test('suggestions: never mention the unlock, and none once every game has been opened', NY(async () => {
  for (const g of games) assert.doesNotMatch(g.name + g.tagline, /unlock|\$|buy|price|free level/i);
  const a = open({ saved: { ...SUGGEST, 'cozy.opened': JSON.stringify(Object.fromEntries(games.map((g) => [g.id, true]))) } });
  await a.settle();
  assert.equal(a.pending.size, 0);
}));

test('in a browser there are no reminders', () => {
  const a = open({ native: false, saved: { 'kindred.daily.v1.completed': '["2026-12-27"]' } });
  assert.equal(a.R.available, false);
  assert.equal(a.R.shouldOffer(), false);
});

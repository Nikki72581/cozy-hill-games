// The problem reports in app/problems.js: what is noticed, what is sent, and that "off" means off.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (f) => fs.readFileSync(new URL(`../app/${f}`, import.meta.url), 'utf8');
const code = read('problems.js'), cozy = read('cozy.js');
const YES = { 'cozy.counts.on': 'true', 'cozy.problems.on': 'true' };
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';

function open({ saved = {}, game = 'pour', native = true, online = true, ua = IPHONE, platform = 'ios', device, froze = false, inputs = [], bridge = false, version = '1.3', reply = async () => ({ ok: true, status: 200 }) } = {}) {
  const sent = [], timers = [], on = {}, told = [];
  let worker = null;
  const listen = (name, f) => { (on[name] = on[name] || []).push(f); };
  const w = {
    COZY_GAME: game, COZY_BUILD: 'abc1234', COZY_DEVICE: device,
    COZY_CONFIG: { appVersion: version, build: '9999999', freeLevels: 20, games: [{ id: 'pour', name: 'Pour' }], counts: { url: 'https://db.test', key: 'k' } },
    localStorage: { getItem: (k) => (k in saved ? saved[k] : null), setItem: (k, v) => { saved[k] = String(v); }, removeItem: (k) => { delete saved[k]; } },
    navigator: { onLine: online, userAgent: ua },
    document: { addEventListener: listen, hidden: false, documentElement: { dataset: { theme: 'dark' } }, querySelectorAll: () => inputs, getElementById: () => null },
    location: { search: '', href: '' }, history: {}, URLSearchParams, Date, URL, addEventListener: listen,
    setTimeout: (f) => timers.push(f), setInterval() {},
    Worker: class { constructor() { worker = this; } postMessage(m) { told.push(m); } },
    fetch: async (url, o) => { if (url.includes('problem')) { sent.push(...JSON.parse(o.body).reports); return reply(); } return { ok: true }; },
  };
  if (native) w.Capacitor = { isNativePlatform: () => true, getPlatform: () => platform, Plugins: {} };
  w.window = w;
  vm.runInNewContext(code, w);
  if (bridge) vm.runInNewContext(cozy, w);
  if (worker) worker.onmessage({ data: { before: froze } });
  const tick = () => new Promise((r) => setImmediate(r));
  return {
    w, P: w.CozyProblems, Cozy: w.Cozy, saved, sent, told, tick,
    fire: (name, e = {}) => (on[name] || []).forEach((f) => f(e)),
    fail(message, stack) { const error = Object.assign(new Error(message), { stack }); this.fire('error', { target: w, error, message }); },
    worker: (data) => worker.onmessage({ data }),
    settle: async () => { await tick(); timers.splice(0).forEach((f) => f()); await tick(); },
    waiting: () => JSON.parse(saved['cozy.problems.waiting'] || '[]'),
  };
}

test('an error is sent with where it happened and what was being played, and nothing else', async () => {
  const a = open({ saved: { ...YES, 'pour.look': '"woodland"' }, device: { type: 'iPhone', os: '26.2', launch: 'L1' } });
  a.P.playing({ mode: 'challenge', tier: 'hard', level: 7 });
  a.fail("undefined is not an object (evaluating 'a.b')", 'draw@capacitor://localhost/games/pour/game.js:12:34\nglobal code@capacitor://localhost/cozy.js:5:6');
  await a.settle();
  assert.equal(a.sent.length, 1);
  const { day, ...r } = a.sent[0];
  assert.match(day, /^\d{4}-\d\d-\d\d$/);
  assert.deepEqual(r, {
    kind: 'error', message: "undefined is not an object (evaluating 'a.b')", place: 'game.js:12:34 < cozy.js:5:6',
    game: 'pour', mode: 'challenge', tier: '', level: 7, theme: 'woodland dark', version: '1.3', build: 'abc1234', device: 'iPhone', os: 'iOS 26.2', n: 1,
  });
  assert.equal(a.waiting().length, 0);
});

test('promises that fail are caught too, whatever they fail with', async () => {
  const a = open({ saved: { ...YES } });
  a.fire('unhandledrejection', { reason: 'no luck' });
  a.fire('unhandledrejection', { reason: undefined });
  a.fire('unhandledrejection', { reason: { secret: 'saved progress' } });
  assert.deepEqual(a.waiting().map((r) => [r.message, r.n]), [['no luck', 1], ['A promise failed without saying why', 2]]);
});

test('addresses, emails, long numbers, long quotes and typed text are taken out', () => {
  const a = open({ saved: { ...YES }, inputs: [{ value: 'MYCODE' }] });
  a.fail(`Bad MYCODE at https://x.test/a?b=1 from me@home.test 123456789 "${'{progress}'.repeat(5)}" ${'x'.repeat(400)}`, '');
  const { message } = a.waiting()[0];
  for (const gone of ['MYCODE', 'x.test', 'me@home', '123456789', 'progress']) assert.ok(!message.includes(gone), gone);
  assert.ok(message.length <= 200);
});

test('players who only said yes to play counts are asked again, and nothing is sent until they answer', async () => {
  const a = open({ saved: { 'cozy.counts.on': 'true' }, bridge: true });
  a.fail('Oops', '');
  await a.settle();
  assert.equal(a.sent.length, 0);
  assert.equal(a.Cozy.counts.asked(), false);
  assert.equal(a.Cozy.counts.saidYesBefore(), true);
  assert.equal(a.Cozy.counts.isOn(), true); // their counts carry on
  a.Cozy.counts.set(true);
  await a.settle();
  assert.equal(a.sent.length, 1);
  assert.equal(a.Cozy.counts.asked(), true);
});

test('players who said no before stay off, and are not asked again', async () => {
  const a = open({ saved: { 'cozy.counts.on': 'false' }, bridge: true });
  a.fail('Oops', '');
  await a.settle();
  assert.equal(a.Cozy.counts.asked(), true);
  assert.equal(a.waiting().length, 0);
  assert.equal(a.saved['cozy.problems.open'], undefined);
});

test('a new player who has not answered: it waits, then one answer covers both', async () => {
  const a = open({ bridge: true });
  a.fail('Oops', '');
  await a.settle();
  assert.equal(a.sent.length, 0);
  assert.equal(a.Cozy.counts.asked(), false);
  assert.equal(a.Cozy.counts.saidYesBefore(), false);
  a.Cozy.counts.set(false);
  await a.settle();
  assert.equal(a.sent.length, 0);
  assert.equal(a.waiting().length, 0);
  assert.equal(a.Cozy.counts.asked(), true);
});

test('switching off deletes what is waiting, stops noticing, and tells the freeze watcher', async () => {
  const a = open({ saved: { ...YES }, online: false, bridge: true });
  a.fail('Oops', '');
  a.Cozy.counts.set(false);
  a.fail('Again', '');
  a.worker({ frozen: 9000 });
  assert.equal(a.waiting().length, 0);
  assert.equal(a.saved['cozy.problems.open'], undefined);
  assert.equal(a.told.at(-1).front, false);
});

test('a page that never got to leave is a possible sudden close, with what was being played', async () => {
  const saved = { ...YES };
  open({ saved, bridge: true }).Cozy.gate(3, 'zen');
  const b = open({ saved, game: null });
  await b.settle();
  assert.deepEqual(b.sent.map((r) => [r.kind, r.message, r.game, r.mode, r.level]), [['closed', 'Possibly closed suddenly', 'pour', 'zen', 3]]);
  assert.ok(!('launch' in b.sent[0]));
});

test('moving to another game, leaving the app and updating it are not sudden closes', async () => {
  const saved = { ...YES };
  open({ saved }).fire('pagehide');
  const b = open({ saved });
  b.w.document.hidden = true;
  b.fire('visibilitychange');
  const c = open({ saved });
  await c.settle();
  assert.equal(c.sent.length, 0);
  const d = open({ saved, version: '1.4' }); // c was still open when the update came
  await d.settle();
  assert.equal(d.sent.length, 0);
});

test('coming back to the app puts the marker back', async () => {
  const saved = { ...YES }, a = open({ saved });
  a.w.document.hidden = true; a.fire('visibilitychange');
  assert.equal(saved['cozy.problems.open'], undefined);
  a.w.document.hidden = false; a.fire('visibilitychange');
  assert.ok(saved['cozy.problems.open']);
});

test('iPhone: a page shut down while the app stays open is told apart from the app closing', async () => {
  const saved = { ...YES }, device = { type: 'iPhone', os: '26.2', launch: 'A' };
  open({ saved, device });
  const b = open({ saved, device });
  await b.settle();
  assert.equal(b.sent[0].message, 'The page was shut down and opened again');
  const c = open({ saved, device: { ...device, launch: 'B' } });
  await c.settle();
  assert.equal(c.sent[0].message, 'Possibly closed suddenly');
});

test('freezes: one that ended, and one that never did', async () => {
  const saved = { ...YES }, a = open({ saved });
  a.worker({ frozen: 7200 });
  assert.equal(a.waiting()[0].message, 'Stopped responding for 5 to 10 seconds');
  await a.settle();
  const b = open({ saved, froze: true });
  await b.settle();
  assert.deepEqual(b.sent.map((r) => [r.kind, r.message]), [['freeze', "Stopped responding and didn't come back"]]);
});

test('repeats are grouped, and there is a limit on how many different ones are kept', () => {
  const a = open({ saved: { ...YES }, online: false });
  for (let i = 0; i < 1000; i++) a.fail('Same', '');
  for (let i = 0; i < 100; i++) a.fail(`Different ${i}`, '');
  assert.equal(a.waiting().length, 20);
  assert.equal(a.waiting()[0].n, 500);
});

test('offline, or a database that is down: they wait, then go once. Refused ones are let go', async () => {
  const saved = { ...YES };
  const a = open({ saved, online: false }); a.fail('Oops', ''); a.fire('pagehide'); await a.settle();
  assert.equal(a.sent.length, 0);
  const b = open({ saved, reply: async () => ({ ok: false, status: 404 }) }); b.fire('pagehide'); await b.settle();
  assert.equal(b.waiting().length, 1);
  const c = open({ saved }); c.fire('pagehide'); await c.settle();
  assert.equal(c.sent.length, 1);
  assert.equal(c.waiting().length, 0);
  const d = open({ saved, reply: async () => ({ ok: false, status: 400 }) }); d.fail('Bad', ''); await d.settle();
  assert.equal(d.waiting().length, 0);
});

test('a full or broken storage never causes an error of its own', async () => {
  const a = open({ saved: { ...YES, 'cozy.problems.waiting': '{"not":"a list"}', 'cozy.problems.open': '7' }, bridge: true });
  a.w.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
  a.fail('Oops', '');
  assert.equal(a.Cozy.gate(1, 'challenge'), true);
  a.P.set(true);
  await a.settle();
});

test('nothing happens in a browser', async () => {
  const a = open({ native: false, saved: { ...YES }, bridge: true });
  a.fail('Oops', '');
  await a.settle();
  assert.equal(a.waiting().length, 0);
  assert.equal(a.saved['cozy.problems.open'], undefined);
  assert.equal(a.Cozy.gate(1, 'challenge'), true);
});

test('Android phones and tablets are told apart, with the real version', async () => {
  const kind = (ua) => { const a = open({ saved: { ...YES }, platform: 'android', ua }); a.fail('x', ''); const { device, os } = a.waiting()[0]; return `${device}, ${os}`; };
  assert.equal(kind('Mozilla/5.0 (Linux; Android 15; Pixel 8; wv) Chrome/130.0 Mobile Safari/537.36'), 'Android phone, Android 15');
  assert.equal(kind('Mozilla/5.0 (Linux; Android 14; SM-X200; wv) Chrome/130.0 Safari/537.36'), 'Android tablet, Android 14');
  assert.equal(kind('Mozilla/5.0 (Linux; Android 10; K) Chrome/130.0 Mobile Safari/537.36'), 'Android phone, Android ?'); // hidden, not really 10
});

test('Report a problem fills in the same details, from the last game played', () => {
  const saved = { ...YES };
  open({ saved }).P.playing({ mode: 'practice', tier: 'hard', level: 4 });
  const link = open({ saved, game: null }).P.email('support@cozyhillgames.com');
  const text = decodeURIComponent(link);
  assert.ok(link.startsWith('mailto:support@cozyhillgames.com?subject='));
  assert.match(text, /Last game: Pour \(practice, hard\)/);
  assert.match(text, /App version: 1\.3/);
  assert.match(text, /Device: iPhone, iOS 18\.6/);
});

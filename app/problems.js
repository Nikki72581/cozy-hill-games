/* Problem reports (COZ-6): know when the app errors, freezes or closes.
 *
 * Loaded before everything else, by the home screen and by every game in the app
 * (scripts/build.mjs), so it also catches errors while the rest is loading. That's
 * why it shares nothing with cozy.js, which tells it what's being played and
 * whether the player said yes.
 *
 * What it notices
 *   error    an error in a game or on the home screen: what it said, and where in the code
 *   freeze   the page stopped answering for 5 seconds or more, while in front.
 *            problems-worker.js keeps watch, because a frozen page can't watch itself
 *   closed   the last visit ended without leaving properly. A best guess:
 *            closing the app by hand can look the same
 *
 * Each report has the date, game, mode, level, theme, version, and type of device.
 * Never a name, account, device ID, location or saved progress.
 *
 * Reports wait on the device. They're sent to our own database (problems/setup.sql)
 * only once the player has said yes to the note that mentions them. Switching
 * it off deletes what's waiting.
 *
 * Rule number one: never make things worse. Everything here is wrapped so that a
 * failure stays here, and there are limits on how much is kept and sent.
 */
(() => {
  'use strict';
  const config = window.COZY_CONFIG || {};
  const game = window.COZY_GAME || '';
  const cap = window.Capacitor;
  const native = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  const db = config.counts || {};
  const available = native && !!(db.url && db.key);

  const MOST_WAITING = 20;   // different problems kept on the device
  const MOST_A_DAY = 40;     // different problems noted per day
  const MOST_REPEATS = 500;  // times one problem is counted
  const FREEZE = 5000;       // ms without an answer; the worker has the same number

  const quietly = (f) => { try { return f(); } catch { return undefined; } };
  const read = (k, d) => { try { const v = localStorage.getItem('cozy.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } };
  const write = (k, v) => quietly(() => localStorage.setItem('cozy.' + k, JSON.stringify(v)));
  const remove = (k) => quietly(() => localStorage.removeItem('cozy.' + k));

  // "counts.on" is the switch. "problems.on" says they've seen the note about problem
  // reports too: players who only said yes to play counts, in 1.1 or 1.2, haven't.
  const off = () => read('counts.on', null) === false;
  const agreed = () => read('counts.on', null) === true && read('problems.on', null) === true;

  // ---------- What's being played, and on what ----------
  const LEVEL_MODES = ['challenge', 'journey', 'zen'];
  let playing = { mode: '', tier: '', level: 0 };
  function theme() {
    if (!game) return '';
    let look = quietly(() => localStorage.getItem(`${game}.look`)) || '';
    look = quietly(() => JSON.parse(look)) || look; // some games save it with quotes, some without
    const dark = quietly(() => document.documentElement.dataset.theme) === 'dark';
    return [typeof look === 'string' ? look.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24) : '', dark ? 'dark' : 'light'].filter(Boolean).join(' ');
  }
  // On an iPhone the app says which version of iOS it is (GameCenter.swift), because
  // since iOS 26 the page is told an old one. Android phones may hide theirs from the
  // page as "Android 10; K", and then the page has to ask for it.
  let os = '';
  function device() {
    const ua = quietly(() => navigator.userAgent) || '', told = window.COZY_DEVICE || {};
    if (cap && cap.getPlatform && cap.getPlatform() === 'android') {
      const v = /Android (\d+(?:\.\d+)?)(; K\))?/.exec(ua) || [];
      return { device: /Mobile/.test(ua) ? 'Android phone' : 'Android tablet', os: `Android ${os || (v[2] ? '' : v[1]) || '?'}` };
    }
    const v = /OS (\d+)_(\d+)/.exec(ua);
    return { device: told.type || (/iPhone/.test(ua) ? 'iPhone' : 'iPad'), os: `iOS ${told.os || (v ? `${v[1]}.${v[2]}` : '?')}` };
  }
  quietly(() => navigator.userAgentData.getHighEntropyValues(['platformVersion'])
    .then((v) => { os = (/^\d+(\.\d+)?/.exec(v.platformVersion) || [''])[0].replace(/\.0$/, ''); }).catch(() => {}));
  const where = () => ({
    game, ...playing, theme: theme(), version: config.appVersion || '', build: String(window.COZY_BUILD || config.build || ''), ...device(),
  });

  // ---------- Making it safe to send ----------
  // An error's message can hold anything, so it loses web addresses, email addresses,
  // long numbers, longer quoted text (it could be saved progress) and whatever is
  // typed in a box on this page.
  function clean(text) {
    let t = String(text === undefined || text === null ? '' : text).slice(0, 2000);
    for (const box of quietly(() => [...document.querySelectorAll('input, textarea')]) || []) {
      if (box.value && box.value.length > 1) t = t.split(box.value).join('…');
    }
    return t.replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, '[address]')
      .replace(/\S+@\S+/g, '[email]')
      .replace(/(["'`])(?:(?!\1).){25,}(\1|$)/g, '"…"')
      .replace(/\d{6,}/g, '#')
      .replace(/[^\x20-\x7e\u00a0-\uffff]+/g, ' ')
      .replace(/\s+/g, ' ').trim().slice(0, 200);
  }
  // "assets/index-Bx1.js:1:2345 < game.js:90:3": up to three places, nearest first,
  // without the start of the address.
  function places(stack) {
    const found = String(stack || '').match(/[a-z]+:\/\/[^\s()]+?:\d+(?::\d+)?(?=[\s)]|$)/gi) || [];
    return found.slice(0, 3).map(place).filter(Boolean).join(' < ').slice(0, 300);
  }
  const place = (address) => address.replace(/^[a-z]+:\/\/[^/]*\//i, '').replace(/[?#][^:]*/, '').replace(/^games\/[a-z]+\//, '').replace(/[^\w./:-]/g, '').slice(0, 90);

  // ---------- Keeping them ----------
  let sender = 0;
  function add(kind, message, code = '', at = where()) {
    if (!available || off()) return;
    const day = new Date().toISOString().slice(0, 10);
    const waiting = list();
    const same = waiting.find((r) => r.kind === kind && r.message === message && r.place === code && r.game === at.game && r.version === at.version && r.day === day);
    if (same) same.n = Math.min(MOST_REPEATS, same.n + 1);
    else {
      const today = read('problems.today', {}), n = today.day === day ? today.n : 0;
      if (waiting.length >= MOST_WAITING || n >= MOST_A_DAY) return;
      write('problems.today', { day, n: n + 1 });
      waiting.push({ day, kind, message, place: code, ...at, n: 1 });
    }
    write('problems.waiting', waiting);
    if (!sender) sender = setTimeout(() => { sender = 0; send(); }, 5000); // together, if there are several
  }
  const list = () => { const v = read('problems.waiting', []); return Array.isArray(v) ? v.filter((r) => r && typeof r === 'object') : []; };

  // ---------- Sending them ----------
  async function send() {
    if (!available || !agreed() || navigator.onLine === false) return;
    const batch = list();
    if (!batch.length) return;
    // Taken off the pile first: losing a few now and then beats sending them twice.
    write('problems.waiting', []);
    try {
      const res = await fetch(`${db.url}/rest/v1/rpc/add_problem_reports`, {
        method: 'POST', keepalive: true, credentials: 'omit',
        headers: { apikey: db.key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ reports: batch }),
      });
      if (res.ok || res.status === 400 || res.status === 413) return; // taken, or never will be
    } catch { /* no connection */ }
    if (!off()) write('problems.waiting', [...batch, ...list()].slice(0, MOST_WAITING));
  }

  // ---------- Errors ----------
  // Browsers report this one when nothing is wrong.
  const HARMLESS = /ResizeObserver loop/;
  function noteError(error, message, code) {
    const isError = error && typeof error === 'object' && 'message' in error;
    const said = isError ? `${error.name && error.name !== 'Error' ? `${error.name}: ` : ''}${error.message}` : typeof error === 'string' ? error : message;
    if (HARMLESS.test(said)) return;
    add('error', clean(said) || 'Unknown error', places(isError && error.stack) || code || '');
  }
  window.addEventListener('error', (e) => quietly(() => {
    const el = e.target;
    if (el && el !== window && el.tagName) { // a file that didn't load. Only scripts stop a game
      if (el.tagName === 'SCRIPT') add('error', "A script didn't load", place(el.src || ''));
      return;
    }
    noteError(e.error, e.message, e.filename ? place(`${e.filename}:${e.lineno}:${e.colno}`) : '');
  }), true);
  window.addEventListener('unhandledrejection', (e) => quietly(() => noteError(e.reason, 'A promise failed without saying why', '')));

  // ---------- Sudden closes ----------
  // While the page is in front, a marker is kept on the device. Leaving takes it away,
  // whether to another game, another app or the lock screen. If it's still there the
  // next time a page opens, the last one never got to leave.
  const OPEN = 'problems.open';
  const launch = (window.COZY_DEVICE || {}).launch || ''; // new each time the iPhone app starts; never sent
  let keepMarker = false; // only for testing a sudden close
  function mark() { if (available && !off() && !document.hidden) write(OPEN, { ...where(), launch }); }
  function unmark() { if (!keepMarker) remove(OPEN); }

  const left = available ? read(OPEN, null) : null;
  unmark();
  // If the page froze first, the worker of that page left a note about it.
  async function lastTime() {
    const froze = await worker.lastFreeze();
    if (!left || typeof left !== 'object' || left.version !== (config.appVersion || '')) return; // or the app was just updated
    const { launch: before, ...at } = left;
    if (froze) add('freeze', "Stopped responding and didn't come back", '', at);
    // The same launch of the app, so only the page went: iOS shut it down, usually for memory.
    else if (launch && before === launch) add('closed', 'The page was shut down and opened again', '', at);
    else add('closed', 'Possibly closed suddenly', '', at);
  }

  // ---------- Freezes ----------
  const HOW_LONG = [[10, '5 to 10 seconds'], [30, '10 to 30 seconds'], [Infinity, 'more than 30 seconds']];
  const worker = watch();
  function watch() {
    const nobody = { say() {}, lastFreeze: async () => false };
    if (!available || !window.Worker) return nobody;
    let answer = () => {};
    const first = new Promise((ok) => { answer = ok; setTimeout(() => ok(false), 4000); });
    try {
      const w = new Worker(`${game ? '../../' : './'}problems-worker.js`);
      w.onmessage = ({ data }) => quietly(() => {
        if (data.before !== undefined) answer(data.before);
        if (data.frozen >= FREEZE) add('freeze', `Stopped responding for ${HOW_LONG.find(([s]) => data.frozen < s * 1000)[1]}`);
      });
      w.onerror = (e) => { if (e.preventDefault) e.preventDefault(); answer(false); };
      return { say: (m) => quietly(() => w.postMessage(m)), lastFreeze: () => first };
    } catch { return nobody; }
  }
  const beat = () => worker.say({ front: !document.hidden && !off() });

  // ---------- For cozy.js and home.js ----------
  window.CozyProblems = {
    available,
    // What's being played now, from Cozy.gate
    playing({ mode = '', tier = '', level = 0 } = {}) {
      quietly(() => {
        playing = { mode: String(mode || ''), tier: mode === 'practice' ? String(tier || '') : '', level: LEVEL_MODES.includes(mode) ? Math.min(9999, Math.max(0, Math.floor(Number(level)) || 0)) : 0 };
        if (game) write('problems.last', where()); // for "Report a problem". Stays on the device
        mark();
      });
    },
    // Has the note that mentions problem reports been answered?
    asked: () => !available || off() || read('problems.on', null) !== null,
    set(on) {
      write('problems.on', !!on);
      if (on) { mark(); send(); return; }
      for (const k of ['problems.waiting', 'problems.today', OPEN]) remove(k);
      beat();
    },
    // The email behind "Report a problem", with the details filled in for the player to see and change.
    email(address) {
      const now = where(), last = read('problems.last', null) || {};
      const name = ((config.games || []).find((g) => g.id === last.game) || {}).name;
      const doing = [last.mode, last.tier, last.level ? `level ${last.level}` : ''].filter(Boolean).join(', ');
      const lines = [
        'What happened?', '', '', '',
        'These details help us find it. Remove anything you would rather not send.',
        `Date: ${new Date().toISOString().slice(0, 10)}`,
        name ? `Last game: ${name}${doing ? ` (${doing})` : ''}` : '',
        last.theme ? `Theme: ${last.theme}` : '',
        `App version: ${now.version}${now.build ? ` (${now.build}${last.build ? `, game ${last.build}` : ''})` : ''}`,
        native ? `Device: ${now.device}, ${now.os}` : '',
      ].filter((l, i) => i < 4 || l);
      return `mailto:${address}?subject=${encodeURIComponent('A problem in Cozy Hill')}&body=${encodeURIComponent(lines.join('\r\n'))}`;
    },
    // The test buttons in Settings, in test builds only
    test: {
      error() { setTimeout(() => { throw new Error('Test error'); }, 0); },
      freeze(seconds = 8) { const end = Date.now() + seconds * 1000; while (Date.now() < end) { /* frozen */ } },
      close() { keepMarker = true; mark(); },
    },
  };
  if (!available) return;

  quietly(() => {
    mark();
    lastTime().catch(() => {});
    beat();
    setInterval(() => quietly(beat), 1000);
    document.addEventListener('visibilitychange', () => quietly(() => {
      beat();
      if (document.hidden) unmark(); else { mark(); send(); }
    }));
    window.addEventListener('pagehide', () => quietly(() => { worker.say({ front: false }); unmark(); }));
    window.addEventListener('pageshow', (e) => quietly(() => { if (e.persisted) { mark(); beat(); } }));
    setTimeout(send, 6000); // after the play counts, once the screen has settled
  });
})();

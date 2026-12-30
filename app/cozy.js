/* Cozy Hill bridge.
 *
 * Loaded by the home screen and, inside the app, by every game before the
 * game's own scripts (scripts/build.mjs adds it). It is not part of the games'
 * web versions, so a game always checks for it first. A game calls it in two
 * places: as play is about to start (the menu closes, or the next level
 * loads), and when a level is finished:
 *
 *   if (window.Cozy && !Cozy.gate(level, mode, tier)) return;   // opens the paywall
 *   if (window.Cozy) Cozy.levelDone(level, { mode, tier });   // every mode, daily and practice too
 *
 * A daily with a leaderboard also passes { day, score }: the puzzle's date, and
 * the score, or null if this finish isn't ranked (gamecenter.js).
 *
 * What's free (agreed Dec 2026)
 *   challenge, zen, journey   the first `freeLevels` levels (games.json; 20)
 *   daily                     always
 *   practice                  the easiest tier ("easy") only
 *
 * What it does
 *   - knows how many levels of each game are free (cozy-config.js, from games.json)
 *   - remembers whether "Unlock everything" was bought
 *   - remembers each game's furthest level, for the home screen tiles
 *   - opens the paywall and the home screen
 *   - turns each game's "More games" menu button into a way back home
 *
 * The purchase goes through `Cozy.store`. In the iPhone app it is Apple's
 * App Store (StoreKit) and in the Android app it is Google Play, both through
 * the @capgo/native-purchases plugin, product `productId` in games.json. In a browser it is a test stand-in that saves
 * the unlock on this device and costs nothing.
 *
 * Play counts: the app adds up which games, modes and levels get played, and
 * sends the totals to our own database (counts/setup.sql). See "Play counts" below.
 * One switch covers them and the problem reports, which are in problems.js.
 *
 * Haptics: the games ask for vibration through navigator.vibrate, which iPhones
 * don't have. In the app this file supplies it and plays each pattern on the
 * phone's own haptics (@capacitor/haptics), so the games need no changes.
 */
(() => {
  'use strict';
  const config = window.COZY_CONFIG || { freeLevels: 20, games: [] };
  const game = window.COZY_GAME || null;
  const base = game ? '../../' : './';
  const KEY = 'cozy.';

  const store = {
    get(k, d) { try { const v = localStorage.getItem(KEY + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch { /* private mode */ } },
  };

  // Native plugins, present only inside the iPhone and Android apps.
  const cap = window.Capacitor;
  const native = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  const plugin = (name) => (native ? (cap.Plugins && cap.Plugins[name]) || (cap.registerPlugin && cap.registerPlugin(name)) || null : null);

  const android = native && !!cap.getPlatform && cap.getPlatform() === 'android';

  const FREE_MODES = ['daily'];          // always free
  const FREE_TIERS = ['easy'];           // practice tiers that are free
  const PROGRESS_MODES = ['challenge', 'journey']; // what the home screen tile counts

  const info = (id) => config.games.find((g) => g.id === id) || null;
  const freeLevels = (id = game) => {
    const g = info(id);
    return g && Number.isFinite(g.freeLevels) ? g.freeLevels : config.freeLevels;
  };

  // ---------- App review (Android only) ----------
  // Google's reviewers can't buy the unlock, so a code in Settings opens every
  // level for them. games.json holds only the code's SHA-256, since this repo is
  // public. Changing it there turns the old code off everywhere. It never touches
  // the purchase. Apple doesn't allow unlock codes, so the iPhone app has none.
  const review = {
    available: android && !!config.reviewCodeHash,
    isOn: () => review.available && store.get('review', '') === config.reviewCodeHash,
    async enter(code) {
      const text = String(code).toUpperCase().replace(/[^A-Z0-9]/g, '');
      const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
      const hash = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
      if (!review.available || hash !== config.reviewCodeHash) return false;
      store.set('review', hash);
      return true;
    },
    off: () => store.set('review', ''),
  };

  const problems = window.CozyProblems || null; // problems.js, loaded before this
  const heard = []; // who wants to know about a finished level: reminders.js and gamecenter.js
  const Cozy = {
    inApp: true,
    game,
    config,
    android,
    // What the player's own shop is called, for messages.
    shop: android ? { name: 'Google Play', account: 'Google Account' } : { name: 'the App Store', account: 'Apple Account' },

    // ---- The purchase ----
    isUnlocked: () => store.get('unlocked', false) === true || review.isOn(),
    review,

    // Can this level be played? Levels count from 1.
    canPlay(level, mode = 'challenge', tier = '', id = game) {
      if (FREE_MODES.includes(mode) || Cozy.isUnlocked()) return true;
      if (mode === 'practice') return FREE_TIERS.includes(tier);
      return !(Number(level) > freeLevels(id));
    },
    // As play is about to start: true to go ahead, or false after opening the paywall.
    gate(level, mode = 'challenge', tier = '') {
      if (Cozy.canPlay(level, mode, tier)) { countStart(mode, tier); if (problems) problems.playing({ mode, tier, level }); return true; }
      Cozy.showPaywall(level, mode, tier);
      return false;
    },
    freeLevels,

    // ---- Progress, for the home screen ----
    levelDone(level, { mode = 'challenge', tier = '', stars = 0, day = '', score = null } = {}, id = game) {
      if (id) count('done', { game: id, mode, tier, level });
      if (id) store.set('finished', { ...store.get('finished', {}), [id]: true }); // any level, in any mode
      setTimeout(() => heard.forEach((f) => f({ game: id, mode, tier, level, day, score })), 0);
      if (!id || !PROGRESS_MODES.includes(mode)) return;
      const all = store.get('progress', {});
      const p = all[id] || { level: 0, stars: 0 };
      p.level = Math.max(p.level, Number(level) || 0);
      p.stars += Number(stars) || 0;
      all[id] = p;
      store.set('progress', all);
    },
    // Calls back after a finished level, once the game has saved everything about it.
    onLevelDone: (f) => heard.push(f),
    // Games never opened on this device. A game saves something as soon as it opens, so
    // this also knows about games opened before the app kept its own note.
    unopened() {
      const opened = store.get('opened', {});
      let keys = [];
      try { keys = Object.keys(localStorage); } catch { /* private mode */ }
      return config.games.filter((g) => !opened[g.id] && !keys.some((k) => k.startsWith(`${g.id}.`)));
    },
    progress: (id) => (store.get('progress', {})[id] || { level: 0, stars: 0 }),

    // ---- Moving between screens ----
    home() { location.href = base + 'index.html'; },
    // Android's Back button or gesture (MainActivity.java asks this first).
    // Returns true if it was dealt with here, false to leave the app.
    // The home screen adds its own answer (home.js).
    back() {
      if (!game) return false;
      Cozy.home();
      return true;
    },
    play(id, mode = '') { location.href = base + `games/${id}/index.html${mode ? `?mode=${mode}` : ''}`; },
    showPaywall(level, mode = 'challenge', tier = '', id = game) {
      const parts = [id || '', Number(level) || 0, mode, tier].map((x) => encodeURIComponent(x));
      location.href = base + `index.html#paywall=${parts.join(':')}`;
    },

    // ---- The store ----
    store: native ? appStore() : testStore(),
  };
  window.Cozy = Cozy;
  if (game) store.set('opened', { ...store.get('opened', {}), [game]: true });

  // ---------- Play counts ----------
  // How many times each game was opened, each mode started and each level
  // finished, and how often the unlock screen was seen. Only in the app, never on
  // the web. Nothing here says who or which device: the phone adds up its own
  // numbers and the database only adds them to one shared total.
  //
  // On unless the player turns it off (Settings), but Apple wants people asked
  // first, so nothing is sent until the note on the home screen is answered.
  // Until then, and with no connection, the numbers wait on the device.
  const counts = config.counts || {};
  const counting = native && !!(counts.url && counts.key);
  const LEVEL_MODES = ['challenge', 'journey', 'zen'];  // where the level number means something
  const MOST_WAITING = 1000, MOST_SENT = 200;           // different numbers kept, and sent at once
  const choice = () => store.get('counts.on', null);    // true, false, or null: not asked yet

  function count(what, { game: id = '', mode = '', tier = '', level = 0 } = {}) {
    if (!counting || choice() === false) return;
    const n = LEVEL_MODES.includes(mode) ? Math.min(9999, Math.max(0, Math.floor(Number(level)) || 0)) : 0;
    const key = [new Date().toISOString().slice(0, 10), config.appVersion || '', id || '', what, mode || '', mode === 'practice' ? tier || '' : '', n].join('|');
    const waiting = store.get('counts.waiting', {});
    if (!(key in waiting) && Object.keys(waiting).length >= MOST_WAITING) return;
    waiting[key] = (waiting[key] || 0) + 1;
    store.set('counts.waiting', waiting);
  }
  // Coming back from the menu isn't a new start, so a mode counts once until another is played.
  let playing = '';
  function countStart(mode, tier) {
    const now = mode + (mode === 'practice' ? tier : '');
    if (now !== playing) count('play', { game, mode, tier });
    playing = now;
  }
  async function sendCounts() {
    if (!counting || choice() !== true || navigator.onLine === false) return;
    const waiting = store.get('counts.waiting', {});
    const batch = Object.entries(waiting).slice(0, MOST_SENT);
    if (!batch.length) return;
    // Taken off the pile first: losing a few now and then beats counting them twice.
    for (const [k] of batch) delete waiting[k];
    store.set('counts.waiting', waiting);
    const rows = batch.map(([k, n]) => {
      const [day, version, id, what, mode, tier, level] = k.split('|');
      return { day, version, game: id, what, mode, tier, level: Number(level), n };
    });
    let refused = false;
    try {
      const res = await fetch(`${counts.url}/rest/v1/rpc/add_play_counts`, {
        method: 'POST', keepalive: true, credentials: 'omit',
        headers: { apikey: counts.key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ counts: rows }),
      });
      if (res.ok) return;
      refused = res.status === 400 || res.status === 413; // it will never be accepted, so let it go
    } catch { /* no connection */ }
    if (refused || choice() === false) return;
    const now = store.get('counts.waiting', {});
    for (const [k, n] of batch) now[k] = (now[k] || 0) + n;
    store.set('counts.waiting', now);
  }
  Cozy.counts = {
    available: counting,
    isOn: () => choice() !== false,
    // Players who said yes before problem reports existed are asked once more.
    asked: () => choice() !== null && (!problems || problems.asked()),
    saidYesBefore: () => choice() === true,
    set(on) {
      store.set('counts.on', !!on);
      if (problems) problems.set(!!on);
      if (on) sendCounts(); else store.set('counts.waiting', {});
    },
    unlockSeen: (from) => count('unlock', from || {}),
  };
  if (counting) {
    if (game) count('open', { game });
    setTimeout(sendCounts, 3000); // once the screen has settled, so it never slows opening
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sendCounts(); });
  }

  // ---------- The App Store and Google Play ----------
  // One non-consumable product. Owning it is checked with the shop at each launch
  // of the home screen, so a refund, a new phone or Family Sharing all come out right.
  function appStore() {
    const IAP = plugin('NativePurchases');
    const id = config.productId;
    const owns = async () => {
      const { purchases } = await IAP.getPurchases({ onlyCurrentEntitlements: true });
      // Google also lists purchases that aren't paid for yet (cash at a shop, say).
      // Only state "1" is paid.
      return purchases.some((t) => t.productIdentifier === id && !t.revocationDate && (!android || String(t.purchaseState) === '1'));
    };
    // Each change to the unlock counts up, so a slow check that began before a
    // purchase can't finish after it and lock everything again.
    let changes = 0;
    const setUnlocked = (v) => { changes++; store.set('unlocked', v); };
    // Asks Apple again. Returns whether they own it, or false if Apple can't say.
    const recheck = async () => {
      if (!(await owns().catch(() => false))) return false;
      setUnlocked(true);
      return true;
    };
    const s = {
      price: store.get('price', '$3.99'),
      test: false,
      // Price in the player's own currency, and whether they already own it.
      async load() {
        if (!IAP || !id) return;
        try {
          const { products } = await IAP.getProducts({ productIdentifiers: [id], productType: 'inapp' });
          if (products[0] && products[0].priceString) { s.price = products[0].priceString; store.set('price', s.price); }
        } catch { /* offline: keep the last price we saw */ }
        const before = changes;
        try { const ok = await owns(); if (before === changes) setUnlocked(ok); } catch { /* offline: keep what we knew */ }
      },
      // Calls back when a purchase comes through later, outside purchase() below:
      // a parent approves it, or Apple finishes it after a sign-in.
      onUnlocked(callback) {
        if (!IAP || !IAP.addListener) return;
        IAP.addListener('transactionUpdated', async (t) => {
          if (t && t.productIdentifier === id && (await recheck())) callback();
        });
      },
      // true when bought, false when it wasn't completed. Apple reports "cancelled"
      // both when the player cancels and when its own sign-in fails, so this asks
      // Apple what they own before giving up. Throws on other failures, with
      // error.pending when a parent has to approve it first (Ask to Buy).
      async purchase() {
        try {
          await IAP.purchaseProduct({ productIdentifier: id, productType: 'inapp', quantity: 1 });
        } catch (e) {
          const msg = String((e && e.message) || e);
          if (await recheck()) return true;
          if (/cancel/i.test(msg) || (e && e.code === 'USER_CANCELED')) return false; // Google says it in the code
          if (/pending/i.test(msg)) { const err = new Error(msg); err.pending = true; throw err; }
          throw e;
        }
        setUnlocked(true);
        return true;
      },
      // true or false for whether they own it. Throws if Apple couldn't be asked.
      async restore() {
        let failed = null;
        try { await IAP.restorePurchases(); } catch (e) { failed = e; }
        if (await recheck()) return true;
        if (failed) throw failed;
        setUnlocked(false);
        return false;
      },
      reset() {},
    };
    return s;
  }

  // ---------- Test stand-in (browser) ----------
  function testStore() {
    return {
      price: '$3.99',
      test: true,
      async load() {},
      onUnlocked() {},
      async purchase() { store.set('unlocked', true); return true; },
      async restore() { return store.get('unlocked', false) === true; },
      reset() { store.set('unlocked', false); },
    };
  }

  // ---------- Haptics ----------
  // navigator.vibrate(ms) or (pattern): on for ms, off for ms, ... Each "on"
  // becomes one tap of the iPhone's haptics: short ones light, long ones firm.
  const Haptics = plugin('Haptics');
  if (Haptics) {
    const tap = (ms) => {
      const style = ms >= 20 ? 'HEAVY' : ms >= 13 ? 'MEDIUM' : 'LIGHT';
      Haptics.impact({ style }).catch(() => {});
    };
    try {
      navigator.vibrate = (pattern) => {
        const list = Array.isArray(pattern) ? pattern : [pattern];
        let at = 0;
        list.forEach((ms, i) => {
          ms = Number(ms) || 0;
          if (i % 2 === 0 && ms > 0) setTimeout(() => tap(ms), at);
          at += ms;
        });
        return true;
      };
    } catch { /* read-only: no haptics */ }
  }

  // ---------- Opening a game in a given mode ----------
  // games/<id>/index.html?mode=daily sets the game's own saved mode before it
  // starts, using the key games.json gives for that game ("daily": [key, value]).
  if (game) {
    const want = new URLSearchParams(location.search).get('mode');
    const g = info(game);
    if (want && g && g.modes && g.modes[want]) {
      const [k, v] = g.modes[want];
      try { localStorage.setItem(k, v); } catch { /* private mode */ }
      history.replaceState(null, '', location.pathname);
    }
  }

  // The app has no service worker (the files are already on the device), so a
  // game's web-only registration quietly does nothing.
  if (navigator.serviceWorker) {
    try { navigator.serviceWorker.register = () => new Promise(() => {}); } catch { /* read-only: harmless */ }
  }

  // Wording that differs by shop: <span data-shop="android">..</span> and data-shop="ios".
  // The page starts with the iPhone wording, and each app shows only its own.
  if (android && !game) {
    document.addEventListener('DOMContentLoaded', () => {
      document.querySelectorAll('[data-shop]').forEach((el) => { el.hidden = el.dataset.shop !== 'android'; });
    });
  }

  // iPhone and iPad: the home screen and its sheets follow the text size chosen in the phone's Settings,
  // up to twice the usual size. Android does this by itself. 17px is Apple's usual body size.
  if (!game && window.CSS && CSS.supports && CSS.supports('font', '-apple-system-body') && navigator.maxTouchPoints > 0) {
    const fitText = () => {
      const probe = document.createElement('span');
      probe.style.cssText = 'font:-apple-system-body;position:absolute;visibility:hidden';
      document.documentElement.append(probe);
      const size = parseFloat(getComputedStyle(probe).fontSize) || 17;
      probe.remove();
      document.documentElement.style.fontSize = `${Math.min(2, Math.max(1, size / 17)) * 100}%`;
    };
    fitText();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) fitText(); });
  }

  // Inside a game: the menu's "More games" button goes home instead.
  if (game) {
    document.addEventListener('DOMContentLoaded', () => {
      const btn = document.getElementById('mGames');
      if (!btn) return;
      btn.textContent = 'All games';
      btn.addEventListener('click', (e) => { e.stopImmediatePropagation(); e.preventDefault(); Cozy.home(); }, true);
    });
  }
})();

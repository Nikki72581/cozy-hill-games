/* Game Center: leaderboards and achievements (cozy-hill-games#27). iPhone and iPad only.
 *
 * Loaded after cozy.js, by the home screen and by every game in the app. The list
 * is in game-center.json. The Apple side is ios/App/App/GameCenter.swift.
 *
 * It does nothing until the player opens a list from the trophy on the home screen,
 * because turning it on can bring up Apple's sign-in. After that it connects by itself.
 *
 * Nothing about Game Center is worked out as you play. Each time, everything is
 * read from what the games have already saved, so progress made before
 * connecting, or with no connection, counts too. The Swift side only sends Apple what's new.
 */
(() => {
  'use strict';
  const Cozy = window.Cozy;
  if (!Cozy) return;
  const cap = window.Capacitor;
  const ios = !!(cap && cap.isNativePlatform && cap.isNativePlatform() && cap.getPlatform && cap.getPlatform() === 'ios');
  const GC = ios ? (cap.Plugins && cap.Plugins.GameCenter) || null : null;
  const list = Cozy.config.gameCenter;
  const read = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
  const { games } = Cozy.config;
  const DAY = 86400000;
  const whole = (n) => (Number.isInteger(n) && n > 0 ? n : 0);
  const today = () => new Date().toISOString().slice(0, 10); // dailies belong to UTC dates

  // ---------- What they've done ----------
  const dates = (g) => { const v = read(g.dailyDone, []); return Array.isArray(v) ? v.filter((d) => /^\d{4}-\d\d-\d\d$/.test(d) && d <= today()) : []; };
  function longestStreak(all) {
    let best = 0, run = 0, before = NaN;
    for (const t of [...new Set(all)].sort().map((d) => Date.parse(`${d}T00:00:00Z`))) {
      run = t - before === DAY ? run + 1 : 1;
      best = Math.max(best, run);
      before = t;
    }
    return best;
  }
  function measure() {
    const done = Object.fromEntries(games.map((g) => [g.id, dates(g)]));
    const level = Object.fromEntries(games.map((g) => [g.id, whole(Cozy.progress(g.id).level)]));
    const finished = read('cozy.finished', {});
    const played = games.filter((g) => finished[g.id] || level[g.id] || done[g.id].length).length;
    const perDay = {};
    for (const g of games) for (const d of new Set(done[g.id])) perDay[d] = (perDay[d] || 0) + 1;
    // Each game saves its best run of Perfects, for Challenge and each practice tier.
    const perfects = (g) => Math.max(0, ...(g.perfectRuns || []).map((k) => { const r = read(k, null) || {}; return Math.max(whole(r.streak), whole(r.bestStreak), whole(r.best)); }));
    return {
      anyLevel: played,
      gamesPlayed: played,
      streak: longestStreak(Object.values(done).flat()),
      dailiesInOneDay: Math.max(0, ...Object.values(perDay)),
      level: (id) => level[id] || 0,
      perfects: (id) => perfects(games.find((g) => g.id === id) || {}),
    };
  }
  const full = (id) => list.idPrefix + id;

  function report() {
    const m = measure(), day = today();
    const achievements = list.achievements.map((a) => {
      const n = typeof m[a.measure] === 'function' ? m[a.measure](a.game) : m[a.measure];
      return { id: full(a.id), percent: Math.min(100, Math.floor((n / a.goal) * 100)) };
    }).filter((a) => a.percent > 0);
    // Today's scores wait here until the day is over, in case there's no connection.
    const daily = read('cozy.gc.daily', {});
    const scores = list.leaderboards.map((b) => {
      if (b.daily) { const s = daily[b.id]; return s && s.day === day ? { id: full(b.id), score: s.score, day } : null; }
      const score = b.id === 'untangle_level' ? m.level('untangle') : b.id === 'daily_streak' ? m.streak : 0;
      return score ? { id: full(b.id), score, day: '' } : null;
    }).filter(Boolean);
    return { achievements, scores };
  }

  // ---------- Talking to Apple ----------
  const isOn = () => read('cozy.gc.on', false) === true;
  const sync = (banner = false) => { if (GC && isOn()) GC.report({ ...report(), banner }).catch(() => {}); };

  let wanted = ''; // the list they asked for, to show once they're signed in: 'achievements' or 'leaderboards'
  function changed({ signedIn, declined }) {
    const asked = wanted;
    wanted = '';
    if (signedIn) {
      write('cozy.gc.on', true);
      sync();
      if (asked) GC.show({ list: asked }).catch(() => {});
      return;
    }
    // Signed out, or said no: don't connect by itself again, so Apple's sign-in doesn't keep coming back.
    if (declined) write('cozy.gc.on', false);
    if (asked && Cozy.gameCenter.onDeclined) Cozy.gameCenter.onDeclined();
  }

  Cozy.gameCenter = {
    available: !!GC && !!list,
    isOn,
    report,
    // From the home screen: opens one of Game Center's lists, signing in first if need be.
    async open(what = 'achievements') {
      if (!Cozy.gameCenter.available) return;
      wanted = what;
      const { signedIn } = await GC.connect().catch(() => ({}));
      if (signedIn && wanted) changed({ signedIn });
      // Otherwise Apple's sign-in is showing, and "change" says how it went.
    },
    onDeclined: null,
  };

  // A daily's score is kept even before they connect, so today's still counts if they do.
  if (list) {
    Cozy.onLevelDone(({ game, mode, day, score }) => {
      const board = mode === 'daily' && whole(score) && list.leaderboards.find((b) => b.daily && b.id === `${game}_daily`);
      if (board && day === today()) { // one finished after its day has ended counts for the streak only
        const daily = read('cozy.gc.daily', {}), was = daily[board.id];
        write('cozy.gc.daily', { ...daily, [board.id]: { day, score: was && was.day === day ? Math.min(was.score, score) : score } });
      }
      sync(true);
    });
  }
  if (!Cozy.gameCenter.available) return;

  GC.addListener('change', changed);
  const start = () => { if (isOn()) GC.connect().then((r) => { if (r && r.signedIn) sync(); }).catch(() => {}); };
  start();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
})();

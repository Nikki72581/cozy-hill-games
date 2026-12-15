/* Cozy Hill bridge.
 *
 * Loaded by the home screen and, inside the app, by every game before the
 * game's own scripts (scripts/build.mjs adds it). It is not part of the games'
 * web versions, so a game always checks for it first:
 *
 *   if (window.Cozy && !Cozy.canPlay(level)) { Cozy.showPaywall(level); return; }
 *   if (window.Cozy) Cozy.levelDone(level);
 *
 * What it does
 *   - knows how many levels of each game are free (cozy-config.js, from games.json)
 *   - remembers whether "Unlock everything" was bought
 *   - remembers each game's furthest level, for the home screen tiles
 *   - opens the paywall and the home screen
 *   - turns each game's "More games" menu button into a way back home
 *
 * The purchase itself goes through `Cozy.store`, which is a stand-in for now
 * (a test unlock saved on this device). The App Store version replaces it with
 * RevenueCat; nothing else changes.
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

  // Modes that are always free, whatever the level.
  const FREE_MODES = ['daily'];

  const info = (id) => config.games.find((g) => g.id === id) || null;
  const freeLevels = (id = game) => {
    const g = info(id);
    return g && Number.isFinite(g.freeLevels) ? g.freeLevels : config.freeLevels;
  };

  const Cozy = {
    inApp: true,
    game,
    config,

    // ---- The purchase ----
    isUnlocked: () => store.get('unlocked', false) === true,

    // Can this level be played? Levels count from 1.
    canPlay(level, mode = 'challenge', id = game) {
      if (FREE_MODES.includes(mode) || Cozy.isUnlocked()) return true;
      return !(Number(level) > freeLevels(id));
    },
    freeLevels,

    // ---- Progress, for the home screen ----
    levelDone(level, { mode = 'challenge', stars = 0 } = {}, id = game) {
      if (!id || FREE_MODES.includes(mode)) return;
      const all = store.get('progress', {});
      const p = all[id] || { level: 0, stars: 0 };
      p.level = Math.max(p.level, Number(level) || 0);
      p.stars += Number(stars) || 0;
      all[id] = p;
      store.set('progress', all);
    },
    progress: (id) => (store.get('progress', {})[id] || { level: 0, stars: 0 }),

    // ---- Moving between screens ----
    home() { location.href = base + 'index.html'; },
    play(id) { location.href = base + `games/${id}/index.html`; },
    showPaywall(level, mode = 'challenge', id = game) {
      location.href = base + `index.html#paywall=${encodeURIComponent(id || '')}:${Number(level) || 0}:${encodeURIComponent(mode)}`;
    },

    // ---- The store (stand-in until RevenueCat is wired up) ----
    store: {
      price: '$5.99',
      test: true,
      async purchase() { store.set('unlocked', true); return true; },
      async restore() { return store.get('unlocked', false) === true; },
      reset() { store.set('unlocked', false); },
    },
  };
  window.Cozy = Cozy;

  // The app has no service worker (the files are already on the device), so a
  // game's web-only registration quietly does nothing.
  if (navigator.serviceWorker) {
    try { navigator.serviceWorker.register = () => new Promise(() => {}); } catch { /* read-only: harmless */ }
  }

  // Inside a game: the menu's "More games" button goes home instead.
  if (game) {
    document.addEventListener('DOMContentLoaded', () => {
      const btn = document.getElementById('mGames');
      if (!btn) return;
      btn.textContent = 'ALL GAMES';
      btn.addEventListener('click', (e) => { e.stopImmediatePropagation(); e.preventDefault(); Cozy.home(); }, true);
    });
  }
})();

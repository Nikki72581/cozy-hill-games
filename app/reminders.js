/* Daily puzzle reminders (cozy-hill-games#64).
 *
 * Loaded right after cozy.js, by the home screen and by every game in the app.
 * Off until the player says yes. The phone keeps the schedule itself
 * (@capacitor/local-notifications): no server, no account, nothing is sent.
 *
 * The rules
 *   - at most one a day, at the time the player picked
 *   - none for a day whose daily is already done, in any game
 *   - after 7 days without opening the app, one last note a week later, then nothing
 *   - tapping one opens that game's daily
 *
 * A daily belongs to a UTC date, and changes at midnight UTC (7 PM in New York
 * in winter). So a reminder is about the puzzle that is current when it appears,
 * which isn't always the date on the phone's calendar.
 *
 * The schedule is worked out again each time a page opens, the app comes back to
 * the front, or a daily is finished.
 */
(() => {
  'use strict';
  const Cozy = window.Cozy;
  if (!Cozy) return;
  const cap = window.Capacitor;
  const native = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  const LN = native ? (cap.Plugins && cap.Plugins.LocalNotifications) || (cap.registerPlugin && cap.registerPlugin('LocalNotifications')) || null : null;
  const read = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

  const DAYS = 7;              // daily reminders ahead of the last time the app was open
  const LAST = 14;             // and one last note this many days ahead
  const FIRST_ID = 6400;       // each place in the plan has its own number, so planning again replaces it
  const DEFAULT_TIME = '09:00';
  const CHANNEL = 'daily';     // Android's name for this kind of notification

  const goodTime = (t) => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  const puzzleDay = (date) => date.toISOString().slice(0, 10);

  // ---------- Which daily ----------
  // Every game saves the dates of its finished dailies ("dailyDone" in games.json).
  const withDaily = Cozy.config.games.filter((g) => g.dailyDone && g.modes && g.modes.daily);
  const doneDates = (g) => { const v = read(g.dailyDone, []); return Array.isArray(v) ? v.filter((d) => typeof d === 'string') : []; };
  // The daily they finish most. A tie, or none yet, goes to the first in games.json: Untangle.
  const favorite = () => withDaily.reduce((best, g) => (!best || doneDates(g).length > doneDates(best).length ? g : best), null);

  // ---------- The plan ----------
  // Everything to schedule, from this moment on: [{ at, last }]
  function plan(now, time, done) {
    const [h, m] = time.split(':').map(Number);
    const at = (days) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, h, m);
    const soon = now.getTime() + 60000; // never one that would appear while they're still here
    const start = at(0).getTime() > soon ? 0 : 1;
    const used = new Set(done), list = [];
    const add = (days, last) => {
      const when = at(days), puzzle = puzzleDay(when);
      if (used.has(puzzle)) return;
      used.add(puzzle); // when the clocks change, two days can fall on the same puzzle
      list.push({ slot: last ? DAYS : days - start, at: when, last });
    };
    for (let i = 0; i < DAYS; i++) add(start + i, false);
    add(LAST, true);
    return list;
  }

  function notification({ slot, at, last }, g) {
    return {
      id: FIRST_ID + slot,
      title: last ? 'Whenever you like' : `Today's ${g.name} is ready`,
      body: last ? `There's a new ${g.name} puzzle every day. We'll stop reminding you now, until you're back.` : 'One small puzzle, whenever you like.',
      schedule: { at, allowWhileIdle: true },
      extra: { game: g.id, mode: 'daily' },
      channelId: CHANNEL,
      autoCancel: true,
      foreground: false,          // no banner on an iPhone while they're already playing
      isExactNotification: false, // exact alarms would send Android players to a settings screen
    };
  }

  const isOn = () => read('cozy.reminders.on', false) === true;
  const time = () => { const t = read('cozy.reminders.time', DEFAULT_TIME); return goodTime(t) ? t : DEFAULT_TIME; };
  const allowed = async () => { try { return (await LN.checkPermissions()).display === 'granted'; } catch { return false; } };
  const allIds = () => Array.from({ length: DAYS + 1 }, (_, i) => ({ id: FIRST_ID + i }));

  async function sync() {
    if (!LN || !isOn() || !(await allowed()) || !isOn()) return;
    const g = favorite();
    if (!g) return;
    const list = plan(new Date(), time(), withDaily.flatMap(doneDates)).map((p) => notification(p, g));
    const keep = new Set(list.map((n) => n.id));
    const drop = allIds().filter(({ id }) => !keep.has(id));
    // Sent together, not one after the other, so leaving the page can't stop it halfway.
    // Only places that aren't in the plan are cleared. The rest are replaced.
    await Promise.all([
      drop.length ? LN.cancel({ notifications: drop }) : null,
      list.length ? LN.schedule({ notifications: list }) : null,
    ]).catch(() => { /* tried again the next time the app opens */ });
  }
  const clear = () => LN.cancel({ notifications: allIds() }).catch(() => {});
  // They're here now, so one still waiting in the notification list has done its job.
  const tidy = () => { if (isOn()) LN.removeDeliveredNotificationsById({ ids: allIds().map(({ id }) => id) }).catch(() => {}); };

  Cozy.reminders = {
    available: !!LN && withDaily.length > 0,
    isOn,
    time,
    allowed,
    plan,
    sync,
    // Turns them on (asking the phone if it hasn't been asked) or off.
    // Returns true if they are now on. False from set(true) means the phone said no.
    async set(on) {
      if (!LN) return false;
      Cozy.reminders.answered();
      if (!on) { write('cozy.reminders.on', false); await clear(); return false; }
      let ok = false;
      try { ok = (await LN.requestPermissions()).display === 'granted'; } catch { /* treated as a no */ }
      write('cozy.reminders.on', ok);
      if (!ok) return false;
      if (Cozy.android) await LN.createChannel({ id: CHANNEL, name: 'Daily puzzle', description: "A reminder when there's a daily puzzle to play", importance: 3, vibration: false }).catch(() => {});
      await sync();
      return true;
    },
    async setTime(t) {
      if (!goodTime(t)) return;
      write('cozy.reminders.time', t);
      await sync();
    },
    // The offer on the home screen: after a first finished daily, until it's answered.
    shouldOffer: () => Cozy.reminders.available && !isOn() && read('cozy.reminders.answered', false) !== true && withDaily.some((g) => doneDates(g).length > 0),
    answered: () => write('cozy.reminders.answered', true),
  };
  if (!Cozy.reminders.available) return;

  // ---------- Keeping it up to date ----------
  tidy();
  sync();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { tidy(); sync(); } });
  Cozy.onLevelDone = (level, { mode }) => { if (mode === 'daily') sync(); }; // the games save the date first

  // ---------- Tapping one ----------
  // The phone holds on to the tap until a page is listening, so this works from a closed app too.
  LN.addListener('localNotificationActionPerformed', ({ actionId, notification: n } = {}) => {
    const to = n && n.extra, g = to && withDaily.find((x) => x.id === to.game);
    if (actionId === 'tap' && g) Cozy.play(g.id, 'daily');
  });
})();

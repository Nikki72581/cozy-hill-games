/* Cozy Hill home screen: game tiles, the unlock card, the paywall and settings. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const { config } = Cozy;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // ---------- Sheets ----------
  // The four pop-up sheets open and close the same way. While one is open, the page behind it can't be
  // reached by touch, keyboard or screen reader. Focus goes to the sheet's title, never straight to a
  // button that buys or agrees. Closing puts it back where it was.
  let sheet = null, opener = null;
  function openSheet(id) {
    const el = $(id);
    if (sheet !== el) opener = document.activeElement && document.activeElement !== document.body ? document.activeElement.id : null;
    sheet = el;
    el.hidden = false;
    $('home').inert = true;
    el.querySelector('.sheet').scrollTop = 0;
    el.querySelector('h2').focus({ preventScroll: true });
  }
  function closeSheet(id) {
    const el = $(id);
    if (el.hidden) return;
    el.hidden = true;
    $('home').inert = false;
    sheet = null;
    // By name, since the tiles are redrawn. The unlock card is gone after a purchase.
    const back = opener && $(opener);
    (back && back.offsetParent ? back : $('settingsBtn')).focus({ preventScroll: true });
    opener = null;
  }
  document.addEventListener('keydown', (e) => {
    if (!sheet) return;
    if (e.key === 'Escape') { e.preventDefault(); Cozy.back(); return; }
    if (e.key !== 'Tab') return;
    const all = [...sheet.querySelectorAll('button, a[href], input')].filter((x) => x.offsetParent && !x.disabled);
    const at = document.activeElement, first = all[0], last = all[all.length - 1];
    if (e.shiftKey ? at === first || !all.includes(at) : at === last || !sheet.contains(at)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
  });

  // The daily puzzle's own date. Every game starts a new one at midnight UTC, which can be the evening before here.
  function renderDaily() {
    $('todayDate').textContent = `Daily · ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`;
  }
  $('buyLabel').textContent = `Unlock for ${Cozy.store.price}`;

  // ---------- Tiles ----------
  function renderTiles() {
    const unlocked = Cozy.isUnlocked();
    // Only once they've opened something: on a first visit every game is new.
    const unopened = Cozy.unopened(), fresh = new Set(unopened.length < config.games.length ? unopened.map((g) => g.id) : []);
    const tiles = config.games.map((g) => {
      const p = Cozy.progress(g.id);
      const free = Cozy.freeLevels(g.id);
      const label = unlocked ? (p.level ? `Level ${p.level}` : 'Start') : `${Math.min(p.level, free)} / ${free}`;
      const pct = unlocked ? 100 : Math.min(100, Math.round((Math.min(p.level, free) / free) * 100));
      return `<a class="tile" href="games/${esc(g.id)}/index.html">
        <picture><source media="(prefers-color-scheme: dark)" srcset="art/${esc(g.id)}-dark.webp" /><img class="tile-art" src="art/${esc(g.id)}-light.webp" alt="" /></picture>
        ${fresh.has(g.id) ? '<span class="new-mark">New to you</span>' : ''}<b>${esc(g.name)}</b>
        <span class="tagline">${esc(g.tagline)}</span>
        <span class="meter">${unlocked ? "" : `<span class="bar"><span style="width:${pct}%"></span></span>`}<span class="count">${esc(label)}</span></span>
      </a>`;
    });
    if (!unlocked) {
      tiles.push(`<button class="tile unlock" id="unlockCard">
        <span class="chips" aria-hidden="true"><span style="background:#7eaea3"></span><span style="background:#eba65d"></span><span style="background:#a497c0"></span><span style="background:#d16942"></span><span style="background:#87a0b3"></span></span>
        <b>Unlock everything</b>
        <span class="tagline">Every level of every game, and the games still to come</span>
        <span class="pill">${esc(Cozy.store.price)} · once</span>
      </button>`);
    }
    const at = $('tiles').contains(document.activeElement) ? [...$('tiles').children].indexOf(document.activeElement) : -1;
    $('tiles').innerHTML = tiles.join('');
    if (at >= 0) ($('tiles').children[at] || $('tiles').lastElementChild).focus({ preventScroll: true }); // keep the reader's place
    const card = $('unlockCard');
    if (card) card.addEventListener('click', () => openPaywall(null));
  }

  // ---------- Paywall ----------
  // from = { game, level, mode } when a game sent the player here, else null
  let from = null;
  function openPaywall(origin) {
    from = origin;
    Cozy.counts.unlockSeen(origin);
    const g = origin && config.games.find((x) => x.id === origin.game);
    const where = !g ? 'Cozy Hill Games'
      : origin.mode === 'practice' ? `${g.name} · ${origin.tier} practice`
      : origin.mode === 'zen' ? `${g.name} · zen level ${origin.level}`
      : origin.mode === 'journey' ? `${g.name} · scene ${origin.level}`
      : `${g.name} · level ${origin.level}`;
    $('pwWhere').textContent = where;
    $('pwCheer').textContent = !g ? 'Everything, for one small price.'
      : origin.mode === 'practice' ? 'Easy practice is free. The harder tiers come with the full collection.'
      : "You've played every free level. Lovely work.";
    $('pwIcons').innerHTML = config.games.map((x) => `<img src="games/${esc(x.id)}/icons/icon.webp" alt="" />`).join('');
    $('pwNote').textContent = '';
    openSheet('paywall');
  }
  function closePaywall() {
    closeSheet('paywall');
    if (location.hash) history.replaceState(null, '', location.pathname);
  }
  function afterUnlock() {
    renderTiles();
    if (from && from.game) Cozy.play(from.game); // straight back into the game
    else closePaywall();
  }
  function thankYou() {
    $('pwNote').textContent = Cozy.store.test ? 'Test purchase: unlocked on this device.' : 'Thank you! Everything is unlocked.';
    buying = true; // nothing else to buy or close until this has been read
    setTimeout(() => { buying = false; $('buyBtn').removeAttribute('aria-disabled'); afterUnlock(); }, Cozy.store.test ? 900 : 2000);
  }
  let buying = false;
  $('buyBtn').addEventListener('click', async () => {
    if (buying) return;
    buying = true;
    $('buyBtn').setAttribute('aria-disabled', 'true'); // not `disabled`, which would lose the reader's place
    $('pwNote').textContent = `Contacting ${Cozy.shop.name}…`;
    try {
      if (await Cozy.store.purchase()) { thankYou(); return; }
      $('pwNote').textContent = "The purchase wasn't completed. You haven't been charged.";
    } catch (e) {
      $('pwNote').textContent = e && e.pending
        ? (Cozy.android ? "Waiting for your payment to go through. Everything unlocks once it does." : "Waiting for approval. Everything unlocks once it's approved.")
        : "The purchase didn't go through. You haven't been charged.";
    }
    $('buyBtn').removeAttribute('aria-disabled');
    buying = false;
  });
  $('notNowBtn').addEventListener('click', () => {
    if (from && from.game) Cozy.play(from.game); // back to the free levels
    else closePaywall();
  });
  async function restore(note) {
    note.textContent = `Checking with ${Cozy.shop.name}…`;
    let message;
    try {
      message = (await Cozy.store.restore()) ? 'Restored. Everything is unlocked.' : `No earlier purchase found for this ${Cozy.shop.account}.`;
    } catch {
      message = `Couldn't check with ${Cozy.shop.name}. Please try again.`;
    }
    renderTiles(); renderSettings();
    note.textContent = message;
  }
  $('restoreBtn').addEventListener('click', () => restore($('pwNote')));
  $('paywall').addEventListener('click', (e) => { if (e.target === $('paywall') && !buying) $('notNowBtn').click(); });

  // ---------- Settings ----------
  const SUPPORT = 'support@cozyhillgames.com';
  function renderSettings() {
    $('setReviewLink').hidden = !Cozy.review.available;
    $('setReview').textContent = Cozy.review.isOn() ? 'End app review' : 'App review';
    $('setReviewForm').hidden = true;
    $('setStatus').textContent = Cozy.review.isOn() ? 'Everything is unlocked for app review.' : Cozy.isUnlocked() ? 'Everything is unlocked. Thank you!' : `Free levels: the first ${config.freeLevels} of each game.`;
    $('setTestReset').hidden = !(Cozy.store.test && Cozy.isUnlocked());
    $('setCountsRow').hidden = !Cozy.counts.available;
    $('setCounts').setAttribute('aria-checked', String(Cozy.counts.isOn()));
    $('setProblem').href = window.CozyProblems ? CozyProblems.email(SUPPORT) : `mailto:${SUPPORT}`;
    $('setTests').hidden = !(config.testing && Cozy.counts.available);
    renderReminders();
    // The button just used may have gone (the review code, say): start again from the title.
    if (sheet === $('settings') && !(document.activeElement && document.activeElement !== document.body && document.activeElement.offsetParent)) $('setTitle').focus({ preventScroll: true });
  }
  $('settingsBtn').addEventListener('click', () => { renderSettings(); openSheet('settings'); });
  $('setClose').addEventListener('click', () => closeSheet('settings'));
  $('setRestore').addEventListener('click', () => restore($('setStatus')));
  $('setCounts').addEventListener('click', () => { Cozy.counts.set(!Cozy.counts.isOn()); renderSettings(); });
  // Only in test builds: makes a problem on purpose, to see it arrive (README, "Problem reports").
  $('setTestError').addEventListener('click', () => { CozyProblems.test.error(); $('setTestsNote').textContent = 'Made an error.'; });
  $('setTestFreeze').addEventListener('click', () => { $('setTestsNote').textContent = 'Freezing for 8 seconds…'; setTimeout(() => { CozyProblems.test.freeze(); $('setTestsNote').textContent = 'Back again.'; }, 100); });
  $('setTestClose').addEventListener('click', () => { CozyProblems.test.close(); $('setTestsNote').textContent = 'Now swipe the app closed, and open it again.'; });
  $('setReview').addEventListener('click', () => {
    if (Cozy.review.isOn()) { Cozy.review.off(); renderTiles(); renderSettings(); return; }
    $('setReviewForm').hidden = !$('setReviewForm').hidden;
    if (!$('setReviewForm').hidden) $('setReviewCode').focus();
  });
  $('setReviewForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const ok = await Cozy.review.enter($('setReviewCode').value).catch(() => false);
    if (!ok) { $('setStatus').textContent = "That code didn't work. Please check it and try again."; return; }
    $('setReviewCode').value = '';
    renderTiles(); renderSettings();
  });
  $('setTestReset').addEventListener('click', () => { Cozy.store.reset(); renderTiles(); renderSettings(); });
  $('settings').addEventListener('click', (e) => { if (e.target === $('settings')) closeSheet('settings'); });

  // ---------- Daily reminders (reminders.js) ----------
  const R = Cozy.reminders;
  const PHONE_SAID_NO = "Notifications are off for Cozy Hill. You can allow them in your phone's Settings.";
  // Settings has two switches, one for each kind, and one time for both.
  const KINDS = [
    { sw: 'setRemind', on: R.isOn, set: R.set, note: $('setRemindNote').textContent },
    { sw: 'setSuggest', on: R.suggesting, set: R.setSuggesting, note: $('setSuggestNote').textContent },
  ];
  async function renderReminders(refused = null) {
    const left = Cozy.unopened().length > 0;
    $('setRemindRow').hidden = !R.available;
    $('setSuggestRow').hidden = !(R.available && (left || R.suggesting())); // nothing left to suggest
    $('setRemindTime').value = R.time();
    // They may have turned notifications off in the phone's own settings since.
    const draw = (allowed) => {
      for (const k of KINDS) {
        const on = k.on() && allowed;
        $(k.sw).setAttribute('aria-checked', String(on));
        $(`${k.sw}Note`).textContent = k === refused || (k.on() && !allowed) ? PHONE_SAID_NO : k.sw === 'setSuggest' && !left ? "You've tried them all." : k.note;
      }
      $('setRemindTimeRow').hidden = !(R.available && allowed && KINDS.some((k) => k.on()));
    };
    draw(true);
    if (R.available && KINDS.some((k) => k.on()) && !(await R.allowed())) draw(false);
  }
  for (const k of KINDS) {
    $(k.sw).addEventListener('click', async () => {
      const want = $(k.sw).getAttribute('aria-checked') !== 'true';
      const on = await k.set(want);
      renderOffer();
      renderReminders(want && !on ? k : null);
    });
  }
  $('setRemindTime').addEventListener('change', () => R.setTime($('setRemindTime').value));
  function renderOffer() {
    $('remindOffer').hidden = !R.shouldOffer();
    $('remindSuggestRow').hidden = !Cozy.unopened().length;
    if (!$('remindTime').value) $('remindTime').value = R.time();
  }
  $('remindNo').addEventListener('click', () => { R.answered(); renderOffer(); });
  $('remindYes').addEventListener('click', async () => {
    $('remindYes').disabled = true;
    await R.setTime($('remindTime').value);
    const on = await R.set(true);
    if (on && !$('remindSuggestRow').hidden && $('remindSuggest').checked) await R.setSuggesting(true);
    $('remindYes').disabled = false;
    renderOffer();
    $('remindNote').textContent = on ? 'All set. You can change this in Settings.' : PHONE_SAID_NO;
  });

  // ---------- Game Center (gamecenter.js, iPhone and iPad) ----------
  const GC = Cozy.gameCenter;
  $('gameCenterBtn').hidden = !GC.available;
  $('gameCenterBtn').addEventListener('click', () => { $('gameCenterNote').textContent = ''; openSheet('gameCenter'); });
  const openList = (list) => { closeSheet('gameCenter'); GC.open(list); };
  $('gcAchievements').addEventListener('click', () => openList('achievements'));
  $('gcLeaderboards').addEventListener('click', () => openList('leaderboards'));
  $('gcClose').addEventListener('click', () => closeSheet('gameCenter'));
  $('gameCenter').addEventListener('click', (e) => { if (e.target === $('gameCenter')) closeSheet('gameCenter'); });
  GC.onDeclined = () => { $('gameCenterNote').textContent = "You're not signed in to Game Center. You can sign in from your device's Settings, under Game Center."; };

  // ---------- The note about play counts and problem reports ----------
  // Shown once, on the home screen. Nothing is sent until it's answered. Players who
  // said yes to play counts before problem reports existed see it once more, worded for
  // them. Meanwhile their counts carry on, and no problem reports are sent.
  function askAboutCounts() {
    if (!Cozy.counts.available || Cozy.counts.asked() || !$('paywall').hidden || !$('settings').hidden) return;
    if (Cozy.counts.saidYesBefore()) {
      $('countsTitle').textContent = 'Can we also know when something breaks?';
      $('countsText').textContent = "You already let Cozy Hill count which games get played. It can now also tell us about errors, freezes and sudden closes, with the type of device, so we can fix them. There's still no name, account or device ID. One switch covers both, so saying no turns off the play counts too.";
      $('countsNo').textContent = 'No, turn both off';
    }
    openSheet('countsNote');
  }
  const answerCounts = (on) => { Cozy.counts.set(on); closeSheet('countsNote'); };
  $('countsYes').addEventListener('click', () => answerCounts(true));
  $('countsNo').addEventListener('click', () => answerCounts(false));

  // ---------- Android's Back button ----------
  // Closes whatever is open. With nothing open, it leaves the app.
  Cozy.back = () => {
    if (!$('countsNote').hidden) return false; // still to be answered: ask again next time
    if (!$('settings').hidden) closeSheet('settings');
    else if (!$('gameCenter').hidden) closeSheet('gameCenter');
    else if (!$('paywall').hidden) { if (!buying) $('notNowBtn').click(); }
    else return false;
    return true;
  };

  // ---------- Start ----------
  renderDaily();
  renderTiles();
  renderOffer();
  // In the app: today's price in the player's currency, and whether they own the unlock.
  Cozy.store.load().then(() => { $('buyLabel').textContent = `Unlock for ${Cozy.store.price}`; renderTiles(); });
  // A purchase that comes through later, such as after a parent approves it.
  Cozy.store.onUnlocked(() => {
    renderTiles(); renderSettings();
    if (!buying && !$('paywall').hidden) thankYou();
  });
  function fromHash() {
    const m = /^#paywall=(.*)$/.exec(location.hash);
    if (!m) return;
    const [game = '', level = '0', mode = 'challenge', tier = ''] = m[1].split(':').map(decodeURIComponent);
    openPaywall({ game, level: Number(level) || 0, mode, tier });
  }
  fromHash();
  window.addEventListener('hashchange', fromHash);
  askAboutCounts();
  window.addEventListener('pageshow', () => { renderDaily(); renderTiles(); renderOffer(); }); // progress may have changed in a game
  document.addEventListener('visibilitychange', () => { if (!document.hidden) renderDaily(); }); // the app may have been left open overnight
})();

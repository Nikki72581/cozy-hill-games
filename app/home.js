/* Cozy Hill home screen: game tiles, the unlock card, the paywall and settings. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const { config } = Cozy;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // The daily puzzle's own date. Every game starts a new one at midnight UTC, which can be the evening before here.
  function renderDaily() {
    $('todayDate').textContent = `Daily · ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`;
  }
  $('buyLabel').textContent = `Unlock for ${Cozy.store.price}`;

  // ---------- Tiles ----------
  function renderTiles() {
    const unlocked = Cozy.isUnlocked();
    const tiles = config.games.map((g) => {
      const p = Cozy.progress(g.id);
      const free = Cozy.freeLevels(g.id);
      const label = unlocked ? (p.level ? `Level ${p.level}` : 'Start') : `${Math.min(p.level, free)} / ${free}`;
      const pct = unlocked ? 100 : Math.min(100, Math.round((Math.min(p.level, free) / free) * 100));
      return `<a class="tile" href="games/${esc(g.id)}/index.html">
        <picture><source media="(prefers-color-scheme: dark)" srcset="art/${esc(g.id)}-dark.webp" /><img class="tile-art" src="art/${esc(g.id)}-light.webp" alt="" /></picture>
        <b>${esc(g.name)}</b>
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
    $('tiles').innerHTML = tiles.join('');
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
    $('paywall').hidden = false;
  }
  function closePaywall() {
    $('paywall').hidden = true;
    if (location.hash) history.replaceState(null, '', location.pathname);
  }
  function afterUnlock() {
    renderTiles();
    if (from && from.game) Cozy.play(from.game); // straight back into the game
    else closePaywall();
  }
  function thankYou() {
    $('pwNote').textContent = Cozy.store.test ? 'Test purchase: unlocked on this device.' : 'Thank you! Everything is unlocked.';
    setTimeout(afterUnlock, Cozy.store.test ? 900 : 1200);
  }
  let buying = false;
  $('buyBtn').addEventListener('click', async () => {
    buying = true;
    $('buyBtn').disabled = true;
    $('pwNote').textContent = `Contacting ${Cozy.shop.name}…`;
    try {
      if (await Cozy.store.purchase()) thankYou();
      else $('pwNote').textContent = "The purchase wasn't completed. You haven't been charged.";
    } catch (e) {
      $('pwNote').textContent = e && e.pending
        ? (Cozy.android ? "Waiting for your payment to go through. Everything unlocks once it does." : "Waiting for approval. Everything unlocks once it's approved.")
        : "The purchase didn't go through. You haven't been charged.";
    }
    $('buyBtn').disabled = false;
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
  $('paywall').addEventListener('click', (e) => { if (e.target === $('paywall')) $('notNowBtn').click(); });

  // ---------- Settings ----------
  function renderSettings() {
    $('setReviewLink').hidden = !Cozy.review.available;
    $('setReview').textContent = Cozy.review.isOn() ? 'End app review' : 'App review';
    $('setReviewForm').hidden = true;
    $('setStatus').textContent = Cozy.review.isOn() ? 'Everything is unlocked for app review.' : Cozy.isUnlocked() ? 'Everything is unlocked. Thank you!' : `Free levels: the first ${config.freeLevels} of each game.`;
    $('setTestReset').hidden = !(Cozy.store.test && Cozy.isUnlocked());
    $('setCountsRow').hidden = !Cozy.counts.available;
    $('setCounts').setAttribute('aria-checked', String(Cozy.counts.isOn()));
  }
  $('settingsBtn').addEventListener('click', () => { renderSettings(); $('settings').hidden = false; });
  $('setClose').addEventListener('click', () => { $('settings').hidden = true; });
  $('setRestore').addEventListener('click', () => restore($('setStatus')));
  $('setCounts').addEventListener('click', () => { Cozy.counts.set(!Cozy.counts.isOn()); renderSettings(); });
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
  $('settings').addEventListener('click', (e) => { if (e.target === $('settings')) $('settings').hidden = true; });

  // ---------- The note about play counts ----------
  // Shown once, on the home screen. Nothing is sent until it's answered.
  function askAboutCounts() {
    if (!Cozy.counts.available || Cozy.counts.asked() || !$('paywall').hidden || !$('settings').hidden) return;
    $('countsNote').hidden = false;
    $('countsYes').focus({ preventScroll: true });
  }
  const answerCounts = (on) => { Cozy.counts.set(on); $('countsNote').hidden = true; };
  $('countsYes').addEventListener('click', () => answerCounts(true));
  $('countsNo').addEventListener('click', () => answerCounts(false));

  // ---------- Android's Back button ----------
  // Closes whatever is open. With nothing open, it leaves the app.
  Cozy.back = () => {
    if (!$('countsNote').hidden) return false; // still to be answered: ask again next time
    if (!$('settings').hidden) $('settings').hidden = true;
    else if (!$('paywall').hidden) { if (!buying) $('notNowBtn').click(); }
    else return false;
    return true;
  };

  // ---------- Start ----------
  renderDaily();
  renderTiles();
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
  window.addEventListener('pageshow', () => { renderDaily(); renderTiles(); }); // progress may have changed in a game
  document.addEventListener('visibilitychange', () => { if (!document.hidden) renderDaily(); }); // the app may have been left open overnight
})();

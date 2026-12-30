// Opens the built app on an Android emulator and tries it (.github/workflows/android.yml).
//
// Opens every game, presses Android's own Back button, and saves screenshots in
// android-check/. It answers "Don't share" first, so these visits never
// reach the real play counts or problem reports. It talks to the app's page the way Chrome's
// developer tools do, which only works in test (debug) builds.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

// Anything unexpected still gets reported on the pull request.
process.on('uncaughtException', (e) => { console.log(`::error::The check itself failed: ${String(e.stack || e).split('\n').slice(0, 4).join(' / ').slice(0, 600)}`); process.exit(1); });

const APP = 'com.cozyhillgames.app', OUT = 'android-check', PORT = 9333;
fs.mkdirSync(OUT, { recursive: true });
const adb = (...a) => execFileSync('adb', a, { timeout: 60000, maxBuffer: 1e8 });
const sh = (...a) => adb('shell', ...a).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (name) => fs.writeFileSync(`${OUT}/${name}.png`, adb('exec-out', 'screencap', '-p'));
const inFront = () => sh('dumpsys', 'activity', 'activities').split('\n').some((l) => l.includes('ResumedActivity') && l.includes(APP));

// Runs code in whatever page the app is showing now.
async function page(code) {
  const pid = sh('pidof', APP).trim();
  adb('forward', `tcp:${PORT}`, `localabstract:webview_devtools_remote_${pid}`);
  const [t] = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).filter((x) => x.type === 'page');
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  try {
    return await new Promise((ok, no) => {
      setTimeout(() => no(new Error('the page did not answer')), 20000);
      ws.onerror = () => no(new Error('could not reach the page'));
      ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: code, returnByValue: true, awaitPromise: true } }));
      ws.onmessage = (m) => {
        const { id, result } = JSON.parse(m.data);
        if (id !== 1) return;
        if (result.exceptionDetails) no(new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text)); else ok(result.result.value);
      };
    });
  } finally { ws.close(); }
}
async function until(what, code, seconds = 60) {
  let last = '';
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(1000)) {
    try { if (await page(code)) return; last = 'not yet'; } catch (e) { last = e.message.split('\n')[0]; }
  }
  throw new Error(`${what}: ${last}`);
}
const HOME = "document.readyState==='complete' && !!document.querySelector('#tiles .tile')";

const passed = [];
try {
  adb('logcat', '-c');
  sh('am', 'start', '-W', '-n', `${APP}/.MainActivity`);
  await until('Home screen', HOME, 120);
  await sleep(2000);
  shot('first-open');
  await page("document.getElementById('countsNo').click()");
  if (await page('Cozy.counts.isOn()')) throw new Error('Play counts are still on');
  await sleep(500);
  shot('home');
  const about = await page(`(()=>{const d=document.createElement('div');d.style.cssText='position:fixed;height:env(safe-area-inset-top);width:env(safe-area-inset-bottom)';document.body.append(d);const r=d.getBoundingClientRect();d.remove();
    return {android:Cozy.android,shop:Cozy.shop.name,width:innerWidth,height:innerHeight,top:r.height,bottom:r.width,webview:(navigator.userAgent.match(/Chrome\\/(\\d+)/)||[])[1]}})()`);
  console.log('::notice::' + JSON.stringify(about));
  if (!about.android) throw new Error('The app does not know it is on Android');

  for (const { id, name } of JSON.parse(fs.readFileSync('games.json', 'utf8')).games) {
    await page(`document.querySelector('a.tile[href*="games/${id}/"]').click()`);
    await until(`${name} opening`, `document.readyState==='complete' && window.COZY_GAME==='${id}'`);
    await sleep(6000);
    shot(id);
    const drawn = await page("[...document.querySelectorAll('canvas')].some((c)=>c.width>50) || document.body.innerText.trim().length>40");
    if (!drawn) throw new Error(`${name} opened but looks empty`);
    sh('input', 'keyevent', 'KEYCODE_BACK');
    await until(`Back from ${name}`, HOME);
    if (!inFront()) throw new Error(`Back from ${name} left the app`);
    passed.push(name);
  }

  // Daily reminders: say yes to the offer, look for the schedule, then tap one with the app closed.
  sh('pm', 'grant', APP, 'android.permission.POST_NOTIFICATIONS');
  await page("localStorage.setItem('untangle.daily.v1.completed', '[\"2026-01-01\"]'); location.reload()");
  await sleep(1000);
  await until('The reminder offer', `${HOME} && !document.getElementById('remindOffer').hidden`);
  shot('reminder-offer');
  await page("document.getElementById('remindYes').click()");
  await until('Reminders turning on', 'Cozy.reminders.isOn()');
  const planned = () => page('Capacitor.Plugins.LocalNotifications.getPending().then((r) => r.notifications.length)');
  let n = 0;
  for (let i = 0; i < 15 && n < 7; i++) { await sleep(1000); n = await planned(); }
  if (n < 7 || n > 8) throw new Error(`Expected 7 or 8 reminders, found ${n}`);
  const alarms = (sh('dumpsys', 'alarm').match(/TimedNotificationPublisher/g) || []).length;
  if (!alarms) throw new Error('Android has no alarms set for the reminders');
  // One right now, made the same way
  await page(`Capacitor.Plugins.LocalNotifications.schedule({ notifications: [{ id: 6499, title: 'Reminder check', body: 'One small puzzle, whenever you like.', channelId: 'daily', autoCancel: true, isExactNotification: false, extra: { game: 'sandfall', mode: 'daily' } }] }).then(() => true)`);
  await sleep(2000);
  sh('input', 'keyevent', 'KEYCODE_HOME');
  await sleep(2000);
  // Closed the way the phone does it. Force-stopping would also drop the reminders.
  const running = () => { try { return sh('pidof', APP).trim(); } catch { return ''; } };
  sh('run-as', APP, 'kill', '-9', running());
  await sleep(2000);
  if (running()) throw new Error('Could not close the app to try the reminder');
  sh('cmd', 'statusbar', 'expand-notifications');
  await sleep(3000);
  shot('reminder');
  sh('uiautomator', 'dump', '/sdcard/screen.xml');
  const spot = /text="Reminder check"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(sh('cat', '/sdcard/screen.xml'));
  if (!spot) throw new Error('The reminder is not in the notification list');
  const [x1, y1, x2, y2] = spot.slice(1).map(Number);
  sh('input', 'tap', String((x1 + x2) >> 1), String((y1 + y2) >> 1));
  await until('Tapping the reminder to open the Sandfall daily', "document.readyState==='complete' && window.COZY_GAME==='sandfall' && JSON.parse(localStorage.getItem('sandfall.mode'))==='daily'", 90);
  await sleep(4000);
  shot('reminder-opened');
  console.log(`::notice::${n} reminders planned. Tapping one with the app closed opened the Sandfall daily`);
  sh('input', 'keyevent', 'KEYCODE_BACK');
  await until('Back from the reminder', HOME);

  // Suggesting a game: as if Pour had never been opened
  const idea = await page(`(async () => { for (const k of Object.keys(localStorage)) if (k.startsWith('pour.')) localStorage.removeItem(k);
    localStorage.setItem('cozy.opened', '{}'); await Cozy.reminders.setSuggesting(true);
    const { notifications } = await Capacitor.Plugins.LocalNotifications.getPending(); return (notifications.find((x) => x.id === 6410) || {}).title; })()`);
  if (idea !== "Haven't met Pour yet?") throw new Error(`Expected a suggestion for Pour, found ${idea}`);
  console.log('::notice::A game suggestion was planned for Pour, the one game not opened');
  await page('location.reload()');
  await sleep(1000);
  await until('Home again', HOME);
  shot('new-to-you');

  await page("document.getElementById('unlockCard').click()");
  await sleep(1000);
  shot('unlock');
  sh('input', 'keyevent', 'KEYCODE_BACK');
  await until('Back closing the unlock sheet', "document.getElementById('paywall').hidden");
  sh('input', 'keyevent', 'KEYCODE_BACK');
  await sleep(3000);
  if (inFront()) throw new Error('Back on the home screen did not leave the app');

  // Problem reports: a real error, freeze and sudden close. In airplane mode, so they wait
  // on the phone to be read here, and never reach the real reports.
  sh('cmd', 'connectivity', 'airplane-mode', 'enable');
  sh('am', 'start', '-W', '-n', `${APP}/.MainActivity`);
  await until('Home for the problem reports', HOME);
  await until('Airplane mode', 'navigator.onLine === false');
  await page('Cozy.counts.set(true)');
  await page(`document.querySelector('a.tile[href*="games/pour/"]').click()`);
  await until('Pour for the problem reports', "document.readyState==='complete' && window.COZY_GAME==='pour'");
  await sleep(3000);
  await page("Cozy.gate(3, 'challenge'); CozyProblems.test.error(); setTimeout(() => CozyProblems.test.freeze(8), 100); true");
  await sleep(20000); // the freeze, and time for the phone to save
  sh('run-as', APP, 'kill', '-9', running());
  await sleep(2000);
  sh('am', 'start', '-W', '-n', `${APP}/.MainActivity`);
  await until('Home after the sudden close', HOME, 90);
  await sleep(5000);
  const reports = await page("JSON.parse(localStorage.getItem('cozy.problems.waiting') || '[]')");
  const got = reports.map((r) => `${r.kind} in ${r.game || 'home'} ${r.mode} ${r.level} on ${r.device}, ${r.os}: ${r.message}`);
  console.log(`::notice::Problem reports: ${got.join(' / ') || 'none'}`);
  await page('Cozy.counts.set(false)');
  sh('cmd', 'connectivity', 'airplane-mode', 'disable');
  // A slow emulator can freeze by itself, so other freezes are fine
  for (const [kind, message] of [['error', 'Test error'], ['freeze', 'Stopped responding for'], ['closed', 'Possibly closed suddenly']]) {
    if (!reports.some((r) => r.kind === kind && r.message.startsWith(message) && r.game === 'pour' && r.level === 3)) throw new Error(`No report of the test ${kind}. Found: ${got.join(' / ') || 'none'}`);
  }
  if (await page("localStorage.getItem('cozy.problems.waiting')")) throw new Error('Switching off left reports on the phone');
  sh('input', 'keyevent', 'KEYCODE_HOME');
  await sleep(1000);

  sh('cmd', 'uimode', 'night', 'yes');
  sh('am', 'start', '-W', '-n', `${APP}/.MainActivity`);
  await sleep(4000);
  shot('home-dark');
  console.log(`::notice::Opened ${passed.join(', ')}. Back went home from each, closed the unlock sheet, then left the app`);
} catch (e) {
  try { shot('problem'); } catch { /* no phone to photograph */ }
  let front = 'unknown';
  try { front = inFront(); } catch { /* the emulator isn't answering */ }
  console.log(`::error::${e.message.split('\n').slice(0, 3).join(' / ')} (worked: ${passed.join(', ') || 'none'}; app in front: ${front})`);
  process.exitCode = 1;
}
const log = adb('logcat', '-d').toString().split('\n');
const crash = log.findIndex((l) => l.includes('FATAL EXCEPTION'));
if (crash >= 0) { console.log(`::error::Crash: ${log.slice(crash, crash + 5).join(' / ').slice(0, 600)}`); process.exitCode = 1; }
const page404 = log.filter((l) => /Capacitor.*(Console|Unable to open asset)/.test(l) && / E /.test(l));
[...new Set(page404.map((l) => l.replace(/^.*? E /, '')))].slice(0, 6).forEach((l) => console.log(`::warning::${l.slice(0, 250)}`));

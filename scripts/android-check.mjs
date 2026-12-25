// Opens the built app on an Android emulator and tries it (.github/workflows/android.yml).
//
// Opens every game, presses Android's own Back button, and saves screenshots in
// android-check/. It answers "Don't count my play" first, so these visits never
// reach the real play counts. It talks to the app's page the way Chrome's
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

  await page("document.getElementById('unlockCard').click()");
  await sleep(1000);
  shot('unlock');
  sh('input', 'keyevent', 'KEYCODE_BACK');
  await until('Back closing the unlock sheet', "document.getElementById('paywall').hidden");
  sh('input', 'keyevent', 'KEYCODE_BACK');
  await sleep(3000);
  if (inFront()) throw new Error('Back on the home screen did not leave the app');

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

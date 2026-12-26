// Opens one game over and over and says how many times it survived.
import { execFileSync } from 'node:child_process';
const v = process.argv[2], TIMES = 12, APP = 'com.cozyhillgames.app', id = v.startsWith('pour') ? 'pour' : 'untangle';
const sh = (...a) => execFileSync('adb', ['shell', ...a], { timeout: 25000 }).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function page(code) {
  execFileSync('adb', ['forward', 'tcp:9333', `localabstract:webview_devtools_remote_${sh('pidof', APP).trim()}`], { timeout: 20000 });
  const [t] = (await (await fetch('http://127.0.0.1:9333/json', { signal: AbortSignal.timeout(15000) })).json()).filter((x) => x.type === 'page');
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  try { return await new Promise((ok, no) => { setTimeout(() => no(new Error('no answer')), 20000); ws.onerror = () => no(new Error('no page'));
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: code, returnByValue: true, awaitPromise: true } }));
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id === 1) ok(d.result.result.value); }; }); } finally { ws.close(); }
}
async function until(code, s) { for (const end = Date.now() + s * 1000; Date.now() < end; await sleep(1000)) { try { if (await page(code)) return; } catch { /* again */ } } throw new Error('stopped answering'); }
let n = 0, info = '';
try {
  sh('am', 'start', '-W', '-n', `${APP}/.MainActivity`);
  await until("document.readyState==='complete' && !!document.querySelector('#tiles .tile')", 120);
  // Real choices, but counts go nowhere in this experiment (hunt/patch.mjs)
  await page(`(()=>{localStorage.setItem('cozy.counts.on', '${v === 'tracking-on' ? 'true' : 'false'}')})()`);
  for (; n < TIMES; n++) {
    await page(`location.href='https://localhost/games/${id}/index.html?n=${n}'`);
    await until(`document.readyState==='complete' && location.search==='?n=${n}'`, 45);
    await sleep(6000);
    if (!n) info = await page(`(()=>{const g=document.createElement('canvas').getContext('webgl');const e=g&&g.getExtension('WEBGL_debug_renderer_info');return (g?g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER):'no 3D')+' waiting='+Object.keys(JSON.parse(localStorage.getItem('cozy.counts.waiting')||'{}')).length})()`);
    await page("location.href='https://localhost/index.html'");
    await until("document.readyState==='complete' && !!document.querySelector('#tiles .tile')", 45);
  }
  console.log(`::notice::RESULT ${v}: survived all ${TIMES} openings. ${info}`);
} catch (e) { console.log(`::error::RESULT ${v}: died at opening ${n + 1} of ${TIMES} (${e.message.split('\n')[0]}). ${info}`); process.exitCode = 1; }

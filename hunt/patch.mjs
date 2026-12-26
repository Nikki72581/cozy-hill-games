// Changes one thing in the built app, for the crash experiment.
import fs from 'node:fs';
import path from 'node:path';
const v = process.argv[2], dir = 'www/games/untangle';
const conf = (f) => { const p = 'www/cozy-config.js'; const w = {}; new Function('window', fs.readFileSync(p, 'utf8'))(w); f(w.COZY_CONFIG); fs.writeFileSync(p, `window.COZY_CONFIG = ${JSON.stringify(w.COZY_CONFIG)};\n`); };
const js = (a, b) => { let n = 0; for (const f of fs.readdirSync(dir, { recursive: true })) { if (!f.endsWith('.js')) continue; const p = path.join(dir, f), s = fs.readFileSync(p, 'utf8'), t = s.replace(a, b); if (t !== s) { n++; fs.writeFileSync(p, t); } } if (!n) throw new Error(`nothing to change for ${a}`); };
// Real counts must never be touched: point them at nowhere in every variant.
conf((c) => { c.counts.url = 'https://127.0.0.1:9'; });
if (v === 'no-tracking') conf((c) => { delete c.counts; });
if (v === 'no-smoothing') js(/antialias:(!0|true),alpha:(!0|true)/g, 'antialias:!1,alpha:!0');
if (v.startsWith('plain-cube')) {
  fs.rmSync(dir, { recursive: true }); fs.mkdirSync(dir + '/icons', { recursive: true });
  fs.writeFileSync(dir + '/index.html', `<!doctype html><meta name=viewport content="width=device-width"><body style="margin:0"><canvas id=c style="width:100vw;height:100vh"></canvas><script>
const c=document.getElementById('c');c.width=innerWidth*2;c.height=innerHeight*2;const g=c.getContext('webgl2',{antialias:true,alpha:true});
const sh=(t,s)=>{const x=g.createShader(t);g.shaderSource(x,s);g.compileShader(x);return x};const p=g.createProgram();
g.attachShader(p,sh(g.VERTEX_SHADER,'attribute vec3 a;uniform float t;varying vec3 v;void main(){float s=sin(t),k=cos(t);vec3 q=vec3(a.x*k-a.z*s,a.y,a.x*s+a.z*k);v=a+.5;gl_Position=vec4(q.xy*.8,q.z*.5,1.);}'));
g.attachShader(p,sh(g.FRAGMENT_SHADER,'precision mediump float;varying vec3 v;void main(){gl_FragColor=vec4(v,1.);}'));g.linkProgram(p);g.useProgram(p);
const V=[];for(const [a,b,d] of [[0,1,2],[1,2,0],[2,0,1]])for(const s of [-.5,.5])for(const [x,y] of [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,-.5],[.5,.5],[-.5,.5]]){const q=[];q[a]=x;q[b]=y;q[d]=s;V.push(...q)}
g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array(V),g.STATIC_DRAW);const l=g.getAttribLocation(p,'a');g.enableVertexAttribArray(l);g.vertexAttribPointer(l,3,g.FLOAT,false,0,0);g.enable(g.DEPTH_TEST);const u=g.getUniformLocation(p,'t');
(function f(t){g.viewport(0,0,c.width,c.height);g.clearColor(0,0,0,0);g.clear(16640);g.uniform1f(u,t/900);g.drawArrays(g.TRIANGLES,0,36);requestAnimationFrame(f)})(0);</script>${v === 'plain-cube-blur' ? '<div style="position:fixed;inset:0;background:#fff8;backdrop-filter:blur(6px);display:grid;place-items:center"><h1>Menu</h1></div>' : ''}`);
}
const each = (extra) => { for (const g of ['untangle', 'pour']) { const p = `www/games/${g}/index.html`; fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('<head>', '<head>' + extra)); } };
if (v.endsWith('no-blur')) each('<style>*,*::before,*::after{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}</style>');
if (v.endsWith('no-sound')) each('<script>delete window.AudioContext;delete window.webkitAudioContext;window.AudioContext=window.webkitAudioContext=undefined</script>');
console.log('variant', v);

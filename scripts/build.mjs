// Builds the app into www/: the Cozy Hill shell (app/) plus every game in
// games.json, each in www/games/<id>/.
//
//   node scripts/build.mjs           fetch the latest of each game, then build
//   node scripts/build.mjs --offline  use the copies already in .games-src/
//   node scripts/build.mjs --release  use the exact version of each game recorded
//                                     as "release" in games.json (scripts/pin.mjs)
//   node scripts/build.mjs --design-preview  the 2.0 preview: the versions in
//                                     games.design-preview.json
//
// Each game stays in its own repo and keeps deploying to its own Vercel site.
// This script only changes the copy that goes into the app:
//   - the web-only scripts are left out (pwa.js: the app has no service worker;
//     more-games.js/.css: the app's home screen replaces them; web-limit.js/.css and
//     badges/: the web's level 20 stop, which points to the app stores)
//   - problems.js is added before everything else, so it also catches errors while
//     the game is loading
//   - cozy.js is added before the game's own scripts, so the game can ask
//     window.Cozy about locked levels and the menu's More games button goes home,
//     and reminders.js after it, so finishing a daily updates the reminders
//   - addresses that start at the site root ("/icons/...") are made relative,
//     because in the app each game lives in its own folder
//   - Google Fonts links point at copies bundled in www/fonts/, so the app
//     looks right with no connection.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const offline = process.argv.includes('--offline');
const preview = process.argv.includes('--design-preview');
const release = process.argv.includes('--release') || preview;
if (offline && release) throw new Error('Use --offline or --release, not both');
const config = JSON.parse(fs.readFileSync(path.join(root, 'games.json'), 'utf8'));
if (preview) {
  // The 2.0 preview: the same settings, so nothing added to games.json is missed, with its own version of each game.
  const pins = JSON.parse(fs.readFileSync(path.join(root, 'games.design-preview.json'), 'utf8')).games;
  for (const g of config.games) g.release = pins.find((p) => p.id === g.id)?.release;
  // Trying it out mustn't add to the real play counts or problem reports, and it has no code for app reviewers.
  delete config.counts;
  delete config.reviewCodeHash;
}
const src = path.join(root, '.games-src');
const www = path.join(root, 'www');
const maps = path.join(root, 'maps');
if (release) {
  const unpinned = config.games.filter((g) => !/^[0-9a-f]{40}$/.test(g.release || '')).map((g) => g.id);
  if (unpinned.length) throw new Error(`No release version recorded for ${unpinned.join(', ')}: run npm run pin`);
}
const run = (cmd, cwd) => execSync(cmd, { cwd, stdio: ['ignore', 'pipe', 'inherit'] }).toString();

fs.rmSync(www, { recursive: true, force: true });
fs.rmSync(maps, { recursive: true, force: true });
fs.mkdirSync(path.join(www, 'games'), { recursive: true });
fs.mkdirSync(src, { recursive: true });

// 1. The shell
fs.cpSync(path.join(root, 'app'), www, { recursive: true });
const gc = JSON.parse(fs.readFileSync(path.join(root, 'game-center.json'), 'utf8'));
// Which version of the shell this is, for problem reports
let shell = '';
try { shell = run('git rev-parse --short=7 HEAD', root).trim(); } catch { /* not a git copy */ }
// The shell and every game read the same settings from cozy-config.js.
const publicConfig = {
  build: shell,
  testing: !release, // shows the buttons in Settings that make a problem on purpose
  appVersion: config.appVersion,
  freeLevels: config.freeLevels,
  counts: config.counts,
  productId: config.productId,
  reviewCodeHash: config.reviewCodeHash,
  // Only what the app needs. The names and wording are Apple's to show.
  gameCenter: {
    idPrefix: gc.idPrefix,
    leaderboards: gc.leaderboards.map(({ id, daily }) => ({ id, daily })),
    achievements: gc.achievements.map(({ id, measure, game, goal }) => ({ id, measure, game, goal })),
  },
  games: config.games.map(({ id, name, tagline, freeLevels, modes, dailyDone, perfectRuns }) => ({ id, name, tagline, freeLevels, modes, dailyDone, perfectRuns })),
};
fs.writeFileSync(path.join(www, 'cozy-config.js'), `window.COZY_CONFIG = ${JSON.stringify(publicConfig, null, 2)};\n`);

// Fonts: the families and weights the shell and the games use, from @fontsource.
const FONTS = [
  { pkg: 'cormorant-garamond', family: 'Cormorant Garamond', faces: ['500-normal', '600-normal', '700-normal', '500-italic'] },
  { pkg: 'cabin-condensed', family: 'Cabin Condensed', faces: ['700-normal'] },
  { pkg: 'source-serif-4', family: 'Source Serif 4', faces: ['700-normal'] },
];
fs.mkdirSync(path.join(www, 'fonts'), { recursive: true });
let fontCss = '/* Bundled copies of the Google Fonts the games use (scripts/build.mjs). */\n';
for (const f of FONTS) {
  for (const face of f.faces) {
    const [weight, style] = face.split('-');
    for (const subset of ['latin', 'latin-ext']) {
      const file = `${f.pkg}-${subset}-${face}.woff2`;
      const from = path.join(root, 'node_modules', '@fontsource', f.pkg, 'files', file);
      if (!fs.existsSync(from)) throw new Error(`Missing font ${file}: run npm install`);
      fs.copyFileSync(from, path.join(www, 'fonts', file));
      fontCss += `@font-face{font-family:'${f.family}';font-style:${style};font-weight:${weight};font-display:swap;src:url(${file}) format('woff2')${subset === 'latin' ? '' : ';unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF'}}\n`;
    }
  }
}
fs.writeFileSync(path.join(www, 'fonts', 'fonts.css'), fontCss);
const localFonts = (html, base) => html
  .replace(/<link[^>]*rel="preconnect"[^>]*fonts\.(googleapis|gstatic)\.com[^>]*>\s*/g, '')
  .replace(/<link[^>]*href="https:\/\/fonts\.googleapis\.com\/css2[^"]*"[^>]*>/g, `<link rel="stylesheet" href="${base}fonts/fonts.css" />`);
for (const f of ['index.html', 'privacy.html']) {
  const p = path.join(www, f);
  fs.writeFileSync(p, localFonts(fs.readFileSync(p, 'utf8'), ''));
}

for (const g of config.games) {
  const dir = path.join(src, g.id);
  // 2. Fetch
  // Vercel's build cache can bring back a game's node_modules without the game,
  // and git won't clone into a folder that has anything in it.
  if (!offline && !fs.existsSync(path.join(dir, '.git'))) fs.rmSync(path.join(dir, 'node_modules'), { recursive: true, force: true });
  if (release) {
    if (!fs.existsSync(path.join(dir, '.git'))) run(`git clone --depth 1 https://github.com/${g.repo} ${g.id}`, src);
    // Exactly the recorded commit, with nothing left over from earlier builds.
    run(`git fetch --depth 1 origin ${g.release} && git checkout --quiet --force --detach FETCH_HEAD && git clean -ffdxq`, dir);
    if (run('git rev-parse HEAD', dir).trim() !== g.release) throw new Error(`${g.id}: could not get version ${g.release}`);
  } else if (!offline) {
    if (fs.existsSync(path.join(dir, '.git'))) run('git fetch --depth 1 origin && git reset --hard origin/HEAD', dir);
    else run(`git clone --depth 1 https://github.com/${g.repo} ${g.id}`, src);
  }
  if (!fs.existsSync(dir)) throw new Error(`${g.id}: no source in .games-src (run without --offline)`);
  const sha = run('git rev-parse --short=7 HEAD', dir).trim();

  // 3. Build (Vite games) or take the files as they are
  let out = dir;
  if (g.build === 'vite') {
    if (!fs.existsSync(path.join(dir, 'node_modules'))) run('npm ci --no-audit --no-fund', dir);
    run('npx vite build --base ./ --outDir dist-app --emptyOutDir --sourcemap hidden', dir);
    out = path.join(dir, 'dist-app');
    // The maps back to the readable code stay out of the app. scripts/where.mjs reads them.
    const keep = path.join(maps, `${g.id}-${sha}`);
    for (const f of fs.readdirSync(out, { recursive: true }).filter((f) => f.endsWith('.map'))) {
      fs.mkdirSync(path.dirname(path.join(keep, f)), { recursive: true });
      fs.renameSync(path.join(out, f), path.join(keep, f));
    }
  }
  const dest = path.join(www, 'games', g.id);
  fs.cpSync(out, dest, {
    recursive: true,
    filter: (p) => !/(^|\/)(\.git|node_modules|tests?|docs|dist-app|scripts)(\/|$)/.test(path.relative(out, p)) || p === out,
  });
  for (const f of ['web-limit.js', 'web-limit.css', 'badges', 'region']) fs.rmSync(path.join(dest, f), { recursive: true, force: true });
  for (const f of ['sw.js', 'pwa.js', 'manifest.webmanifest', 'vercel.json', 'README.md', 'CLAUDE.md', 'AGENTS.md']) fs.rmSync(path.join(dest, f), { force: true });

  // 4. Adjust the page
  const page = path.join(dest, 'index.html');
  let html = fs.readFileSync(page, 'utf8');
  html = localFonts(html, '../../')
    .replace(/<script[^>]*src="[^"]*(pwa|more-games|web-limit)[^"]*"[^>]*><\/script>\s*/g, '')
    .replace(/<link[^>]*href="[^"]*(more-games|web-limit)[^"]*\.css[^"]*"[^>]*>\s*/g, '')
    .replace(/<link[^>]*rel="manifest"[^>]*>\s*/g, '')
    .replace(/(src|href)="\/(?!\/)/g, '$1="./')
    .replace(/<head>/i, `<head>\n  <script>window.COZY_GAME = ${JSON.stringify(g.id)}; window.COZY_BUILD = ${JSON.stringify(sha)};</script>\n  <script src="../../cozy-config.js"></script>\n  <script src="../../problems.js"></script>\n  <script src="../../cozy.js"></script>\n  <script src="../../reminders.js"></script>\n  <script src="../../gamecenter.js"></script>\n  <link rel="stylesheet" href="../../cozy-game.css" />`);
  fs.writeFileSync(page, html);
  console.log(`${g.id.padEnd(14)} ${sha}  ${g.build}`);
}
console.log(preview ? 'Built www/ from the isolated design preview revisions' : release ? 'Built www/ from the release versions in games.json' : 'Built www/');

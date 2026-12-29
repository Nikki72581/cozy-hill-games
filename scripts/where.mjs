// Finds the readable code behind a place in a problem report.
//
//   npm run where -- untangle "assets/index-Bx1.js:1:2345"
//
// Untangle and Spheresweeper are squeezed into one long line for the app, so their
// reports need this. The other games' and cozy.js's places can be read as they are.
// It uses the maps saved by the last build (maps/), so build the version in the
// report first: check out that release of this repo and run npm run build:release.
import fs from 'node:fs';
import { SourceMap } from 'node:module';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const [game, ...rest] = process.argv.slice(2);
const spots = rest.join(' ').split('<').map((s) => s.trim()).filter(Boolean);
const dir = fs.existsSync(path.join(root, 'maps')) && fs.readdirSync(path.join(root, 'maps')).find((d) => d.startsWith(`${game}-`));
if (!game || !spots.length) { console.error('Use: npm run where -- untangle "assets/index-Bx1.js:1:2345"'); process.exit(1); }
if (!dir) { console.error(`No maps for ${game}. Run npm run build:release first (only Untangle and Spheresweeper need this).`); process.exit(1); }
console.log(`${dir.replace('-', ', build ')} (check that it matches the report)`);
for (const spot of spots) {
  const m = /^(.*):(\d+):(\d+)$/.exec(spot), file = m && path.join(root, 'maps', dir, `${m[1]}.map`);
  if (!m || !fs.existsSync(file)) { console.log(`${spot}  ->  not in these maps`); continue; }
  const found = new SourceMap(JSON.parse(fs.readFileSync(file, 'utf8'))).findEntry(Number(m[2]) - 1, Number(m[3]) - 1);
  console.log(`${spot}  ->  ${found.originalSource ? `${found.originalSource.replace(/^(\.\.\/)+/, '')}:${found.originalLine + 1}` : 'unknown'}`);
}

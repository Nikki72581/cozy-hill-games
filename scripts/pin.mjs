// Records the newest version of each game in games.json, as the version that
// release builds use (npm run build:release, npm run ios:release).
//
//   npm run pin                every game
//   npm run pin -- untangle    only the games named
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const file = new URL('../games.json', import.meta.url);
const config = JSON.parse(fs.readFileSync(file, 'utf8'));
const names = process.argv.slice(2);
const unknown = names.filter((n) => !config.games.some((g) => g.id === n));
if (unknown.length) {
  console.error(`No game called ${unknown.join(', ')}. Games: ${config.games.map((g) => g.id).join(', ')}`);
  process.exit(1);
}
for (const g of config.games) {
  if (names.length && !names.includes(g.id)) continue;
  const sha = execFileSync('git', ['ls-remote', `https://github.com/${g.repo}`, 'HEAD']).toString().split(/\s/)[0];
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error(`${g.id}: could not read the newest version`);
  const was = g.release ? g.release.slice(0, 7) : 'none';
  console.log(`${g.id.padEnd(14)} ${was === sha.slice(0, 7) ? `${was} (already newest)` : `${was} -> ${sha.slice(0, 7)}`}`);
  g.release = sha;
}
fs.writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`);

// scripts/game-center-setup.mjs against a stand-in for App Store Connect. Apple's real server isn't used.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';

const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
const keyFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'asc-')), 'key.p8');
fs.writeFileSync(keyFile, privateKey.export({ type: 'pkcs8', format: 'pem' }));

async function apple() {
  const made = {}, writes = [], uploads = [];
  let n = 0, failAfter = Infinity, iosVersion = '', enabled = false;
  const add = (type, attributes, parent) => (made[type] ||= []).push({ type, id: `${type}-${++n}`, attributes, parent }) && made[type].at(-1);
  const strip = ({ parent, ...x }) => x;
  const server = http.createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks), url = new URL(req.url, 'http://x'), send = (code, v) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(v ? JSON.stringify(v) : ''); };
    if (url.pathname.startsWith('/upload/')) { uploads.push(raw.length); return send(200); }
    const [h, p, s] = (req.headers.authorization || '').replace('Bearer ', '').split('.');
    if (!crypto.verify('sha256', Buffer.from(`${h}.${p}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s || '', 'base64url'))) return send(401, { errors: [{ title: 'No', detail: 'bad key' }] });
    const parts = url.pathname.split('/').slice(2), type = parts[0];
    if (req.method === 'GET') {
      if (type === 'apps' && !parts[1]) return send(200, { data: [{ type: 'apps', id: 'app', attributes: { name: 'Cozy Hill', bundleId: 'com.cozyhillgames.app' } }] });
      if (parts[2] === 'appStoreVersions') return send(200, { data: iosVersion ? [{ type: 'appStoreVersions', id: 'v13', attributes: { versionString: iosVersion } }] : [] });
      if (parts[2] === 'gameCenterAppVersion') return enabled ? send(200, { data: { type: 'gameCenterAppVersions', id: 'g', attributes: { enabled: true } } }) : send(404, { errors: [] });
      if (parts[2] === 'reviewSubmissions') return send(200, { data: (made.reviewSubmissions || []).map(strip), links: {} });
      if (parts[2] === 'gameCenterDetail') return made.gameCenterDetails ? send(200, { data: strip(made.gameCenterDetails[0]) }) : send(404, { errors: [] });
      const kids = { gameCenterLeaderboardsV2: 'gameCenterLeaderboards', gameCenterAchievementsV2: 'gameCenterAchievements', versions: type.slice(0, -1) + 'Versions', localizations: type.replace('Versions', 'Localizations'), image: 'gameCenterAchievementImages' }[parts[2]];
      const found = (made[kids] || []).filter((x) => x.parent === parts[1]).map(strip);
      return parts[2] === 'image' ? (found[0] ? send(200, { data: found[0] }) : send(404, { errors: [] })) : send(200, { data: found, links: {} });
    }
    if (req.method === 'DELETE') { made[type] = made[type].filter((x) => x.id !== parts[1]); return send(204); }
    const { data } = JSON.parse(raw);
    writes.push({ method: req.method, type, data });
    if (writes.length > failAfter) return send(500, { errors: [{ title: 'Busy', detail: 'try later' }] });
    if (req.method === 'PATCH') { made[type].find((x) => x.id === parts[1]).attributes.assetDeliveryState = { state: 'COMPLETE' }; return send(200, { data }); }
    if (type === 'reviewSubmissionItems') { const r = data.relationships.gameCenterAchievementVersion || data.relationships.gameCenterLeaderboardVersion; made[r.data.type].find((x) => x.id === r.data.id).attributes.state = 'READY_FOR_REVIEW'; }
    const parent = Object.values(data.relationships).find((r) => !Array.isArray(r.data)).data.id;
    const x = add(type, data.attributes, parent);
    if (data.relationships.versions) add(type.slice(0, -1) + 'Versions', { state: 'PREPARE_FOR_SUBMISSION' }, x.id);
    if (type.endsWith('Images')) { const half = data.attributes.fileSize >> 1; x.attributes = { ...x.attributes, assetDeliveryState: { state: 'AWAITING_UPLOAD' }, uploadOperations: [[0, half], [half, data.attributes.fileSize - half]].map(([offset, length]) => ({ method: 'PUT', url: `http://127.0.0.1:${server.address().port}/upload/${x.id}`, offset, length, requestHeaders: [{ name: 'Content-Type', value: 'image/png' }] })) }; }
    return send(201, { data: strip(x) });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const run = (...args) => new Promise((done) => {
    const p = spawn(process.execPath, ['scripts/game-center-setup.mjs', ...args], { cwd: new URL('../', import.meta.url), env: { ...process.env, ASC_API: `http://127.0.0.1:${server.address().port}`, ASC_KEY_ID: 'k', ASC_ISSUER_ID: 'i', ASC_KEY_FILE: keyFile } });
    let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; }); p.on('close', (code) => done({ code, out }));
  });
  return { made, writes, uploads, run, server, failAfter: (k) => { failAfter = k; }, setVersion: (v, on) => { iosVersion = v; enabled = on; } };
}

test('looks first and changes nothing, then creates everything, and a second run adds nothing', async (t) => {
  const a = await apple();
  t.after(() => { a.server.closeAllConnections(); a.server.close(); });
  const look = await a.run();
  assert.equal(look.code, 0, look.out);
  assert.equal(a.writes.length, 0);
  assert.equal((look.out.match(/would create/g) || []).length, 26);

  a.failAfter(20); // stops partway, as if the connection dropped
  const half = await a.run('--create');
  assert.equal(half.code, 1);
  assert.match(half.out, /Busy.*try later/);
  a.failAfter(Infinity);
  const rest = await a.run('--create');
  assert.equal(rest.code, 0, rest.out);
  assert.equal(a.made.gameCenterLeaderboards.length, 4);
  assert.equal(a.made.gameCenterAchievements.length, 22);
  assert.equal(a.made.gameCenterAchievementLocalizations.length, 22);
  assert.equal(a.made.gameCenterAchievementImages.length, 22);
  assert.ok(a.made.gameCenterAchievementImages.every((i) => i.attributes.assetDeliveryState.state === 'COMPLETE'));
  assert.ok(a.uploads.reduce((x, y) => x + y, 0) >= a.made.gameCenterAchievementImages.reduce((x, i) => x + i.attributes.fileSize, 0));

  const daily = a.made.gameCenterLeaderboards.find((l) => l.attributes.vendorIdentifier.endsWith('pour_daily')).attributes;
  assert.match(daily.recurrenceStartDate, /T00:00:00Z$/);
  assert.ok(Date.parse(daily.recurrenceStartDate) > Date.now());
  assert.equal(daily.scoreSortType, 'ASC');
  assert.equal(daily.recurrenceDuration, 'PT24H'); // Apple turns down P1D
  const before = a.writes.length;
  const again = await a.run('--create');
  assert.equal((again.out.match(/already there/g) || []).length, 26);
  assert.equal(a.writes.length, before);

  // Making them testable: only a draft, and it says what's missing first
  assert.match((await a.run('--draft')).out, /no iOS version/);
  const { appVersion } = JSON.parse(fs.readFileSync(new URL('../games.json', import.meta.url)));
  a.setVersion(appVersion, false);
  assert.match((await a.run('--draft')).out, /isn't ticked/);
  assert.equal(a.writes.length, before);
  a.setVersion(appVersion, true);
  const drafted = await a.run('--draft');
  assert.equal(drafted.code, 0, drafted.out);
  assert.equal(a.made.reviewSubmissionItems.length, 26);
  await a.run('--draft');
  assert.equal(a.made.reviewSubmissionItems.length, 26);
  assert.equal(a.made.reviewSubmissions.length, 1);
  assert.ok(!a.writes.some((w) => w.data.attributes && 'submitted' in w.data.attributes)); // never sent for review
});

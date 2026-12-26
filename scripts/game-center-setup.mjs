// Creates the leaderboards and achievements in App Store Connect, from
// game-center.json and the pictures in store/game-center/. Steps: store/game-center.md
//
//   node scripts/game-center-setup.mjs            only shows what's missing
//   node scripts/game-center-setup.mjs --create   creates what's missing
//   node scripts/game-center-setup.mjs --draft    adds them all to a draft submission, which
//                                                 Apple needs before they can be tested
//
// It leaves alone whatever is already there, so it's safe to run again if it stops
// halfway. The one thing it replaces is a picture that never finished uploading.
// It doesn't submit anything to Apple for review.
//
// Needs an App Store Connect API key, given by three settings:
//   ASC_KEY_ID, ASC_ISSUER_ID   from the Integrations page
//   ASC_KEY_FILE                where the downloaded AuthKey_XXXX.p8 is. Keep it out of this folder.
import crypto from 'node:crypto';
import fs from 'node:fs';

const API = process.env.ASC_API || 'https://api.appstoreconnect.apple.com';
const create = process.argv.includes('--create');
const draft = process.argv.includes('--draft');
const root = new URL('../', import.meta.url);
const { idPrefix, leaderboards, achievements } = JSON.parse(fs.readFileSync(new URL('game-center.json', root), 'utf8'));
const { appVersion } = JSON.parse(fs.readFileSync(new URL('games.json', root), 'utf8'));
const { appId: bundleId } = JSON.parse(fs.readFileSync(new URL('capacitor.config.json', root), 'utf8'));
const LOCALE = 'en-US';

const { ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_FILE } = process.env;
if (!ASC_KEY_ID || !ASC_ISSUER_ID || !ASC_KEY_FILE) {
  console.error('Set ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_FILE first. The steps are in store/game-center.md');
  process.exit(1);
}
const stop = (why) => { console.error(`${why}\nNothing was created. The steps are in store/game-center.md`); process.exit(1); };
if (/your-/.test(ASC_KEY_ID + ASC_ISSUER_ID)) stop('ASC_KEY_ID or ASC_ISSUER_ID still has the example text. Put your own IDs in.');
if (!fs.existsSync(ASC_KEY_FILE)) stop(`There's no key file at ${ASC_KEY_FILE}`);
const key = crypto.createPrivateKey(fs.readFileSync(ASC_KEY_FILE));
const b64 = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');
function token() {
  const now = Math.floor(Date.now() / 1000);
  const text = `${b64({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' })}.${b64({ iss: ASC_ISSUER_ID, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`;
  return `${text}.${crypto.sign('sha256', Buffer.from(text), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
}
async function call(method, path, body, missingIsFine = false) {
  const res = await fetch(path.startsWith('http') ? path : API + path, {
    method, headers: { Authorization: `Bearer ${token()}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body),
  });
  if (res.status === 404 && missingIsFine) return null;
  const text = await res.text();
  if (!res.ok) {
    let why = text.slice(0, 300);
    try { why = JSON.parse(text).errors.map((e) => `${e.title}. ${e.detail}`).join(' / '); } catch { /* not Apple's usual shape */ }
    throw new Error(`${method} ${path.replace(API, '')}: ${res.status} ${why}`);
  }
  return text ? JSON.parse(text) : null;
}
const get = (path, missingIsFine) => call('GET', path, null, missingIsFine);
const post = async (path, type, attributes, relationships, included) => (await call('POST', path, { data: { type, attributes, relationships }, ...(included ? { included } : {}) })).data;
const to = (type, id) => ({ data: { type, id } });
async function all(path) {
  const found = [];
  for (let next = path; next;) { const page = await get(next); found.push(...page.data); next = page.links && page.links.next; }
  return found;
}

// A leaderboard or achievement, then its wording, then its picture. Whatever is there already is kept.
async function setUp(kind, item, existing, detail) {
  const K = kind === 'achievement' ? 'gameCenterAchievement' : 'gameCenterLeaderboard';
  const vendorIdentifier = idPrefix + item.id;
  const done = [];
  let thing = existing.find((x) => x.attributes.vendorIdentifier === vendorIdentifier);
  if (!thing) {
    if (!create) return ['would create'];
    const attributes = kind === 'achievement'
      ? { referenceName: item.name, vendorIdentifier, points: item.points, showBeforeEarned: true, repeatable: false }
      : { referenceName: item.name, vendorIdentifier, defaultFormatter: 'INTEGER', submissionType: 'BEST_SCORE', scoreSortType: item.sort,
        // The dailies change at midnight UTC, so their boards do too. The first day is the next one to start.
        ...(item.daily ? { recurrenceStartDate: new Date(Math.ceil((Date.now() + 3600000) / 86400000) * 86400000).toISOString().replace('.000', ''), recurrenceDuration: 'PT24H', recurrenceRule: 'FREQ=DAILY;INTERVAL=1' } : {}) };
    thing = await post(`/v2/${K}s`, `${K}s`, attributes,
      { gameCenterDetail: to('gameCenterDetails', detail), versions: { data: [{ type: `${K}Versions`, id: '${first}' }] } },
      [{ type: `${K}Versions`, id: '${first}' }]);
    done.push('created');
  }
  const [version] = await all(`/v2/${K}s/${thing.id}/versions`);
  if (!version) throw new Error(`${item.name}: Apple lists no version of it`);
  let words = (await all(`/v2/${K}Versions/${version.id}/localizations`)).find((l) => l.attributes.locale === LOCALE);
  if (!words) {
    if (!create) return [...done, 'would add the wording'];
    words = await post(`/v2/${K}Localizations`, `${K}Localizations`, kind === 'achievement'
      ? { locale: LOCALE, name: item.name, beforeEarnedDescription: item.before, afterEarnedDescription: item.after }
      : { locale: LOCALE, name: item.name, description: item.description, formatterSuffix: ` ${item.suffixes}`, formatterSuffixSingular: ` ${item.suffix}` },
    { version: to(`${K}Versions`, version.id) });
    done.push('wording');
  }
  if (kind === 'achievement') {
    const picture = await get(`/v2/${K}Localizations/${words.id}/image`, true);
    const state = picture && picture.data && picture.data.attributes.assetDeliveryState?.state;
    const unfinished = state === 'AWAITING_UPLOAD' || state === 'FAILED'; // left by a run that stopped halfway
    if (!picture || !picture.data || unfinished) {
      if (!create) return [...done, 'would add the picture'];
      if (unfinished) await call('DELETE', `/v2/${K}Images/${picture.data.id}`);
      const bytes = fs.readFileSync(new URL(`store/game-center/${item.id}.png`, root));
      const image = await post(`/v2/${K}Images`, `${K}Images`, { fileName: `${item.id}.png`, fileSize: bytes.length }, { localization: to(`${K}Localizations`, words.id) });
      for (const u of image.attributes.uploadOperations) {
        const res = await fetch(u.url, { method: u.method, headers: Object.fromEntries((u.requestHeaders || []).map((h) => [h.name, h.value])), body: bytes.subarray(u.offset, u.offset + u.length) });
        if (!res.ok) throw new Error(`${item.name}: the picture didn't upload (${res.status})`);
      }
      await call('PATCH', `/v2/${K}Images/${image.id}`, { data: { type: `${K}Images`, id: image.id, attributes: { uploaded: true } } });
      done.push('picture');
    }
  }
  return done.length ? done : ['already there'];
}

// Adds everything to a draft submission. It stays a draft: this script has no way to submit it.
async function addToDraft(app, detail) {
  const version = (await all(`/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=50`)).find((v) => v.attributes.versionString === appVersion);
  if (!version) throw new Error(`There's no iOS version ${appVersion} in App Store Connect yet. Add it there first, and tick Game Center on its page.`);
  const on = await get(`/v1/appStoreVersions/${version.id}/gameCenterAppVersion`, true);
  if (!on || !on.data || on.data.attributes.enabled === false) throw new Error(`Game Center isn't ticked for iOS version ${appVersion} in App Store Connect. Tick it on that version's page, and save.`);
  console.log(`iOS ${appVersion}: Game Center is on\n`);
  let submission = (await all(`/v1/apps/${app.id}/reviewSubmissions?filter[platform]=IOS&filter[state]=READY_FOR_REVIEW`))[0];
  if (!submission) submission = await post('/v1/reviewSubmissions', 'reviewSubmissions', { platform: 'IOS' }, { app: to('apps', app.id) });
  for (const [K, items, list] of [['gameCenterLeaderboard', leaderboards, 'gameCenterLeaderboardsV2'], ['gameCenterAchievement', achievements, 'gameCenterAchievementsV2']]) {
    const existing = await all(`/v1/gameCenterDetails/${detail.id}/${list}?limit=200`);
    for (const item of items) {
      const thing = existing.find((x) => x.attributes.vendorIdentifier === idPrefix + item.id);
      if (!thing) throw new Error(`${item.name} hasn't been created yet. Run this with --create first.`);
      const [v] = await all(`/v2/${K}s/${thing.id}/versions`);
      const add = ['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED'].includes(v.attributes.state);
      if (add) await post('/v1/reviewSubmissionItems', 'reviewSubmissionItems', undefined, { reviewSubmission: to('reviewSubmissions', submission.id), [`${K}Version`]: to(`${K}Versions`, v.id) });
      console.log(`${item.name.padEnd(30)} ${add ? 'added to the draft' : `already ${v.attributes.state.toLowerCase().replaceAll('_', ' ')}`}`);
    }
  }
  console.log('\nDone. Everything is in a draft submission. Nothing has been sent to Apple for review.');
}

try {
  const app = (await get(`/v1/apps?filter[bundleId]=${bundleId}`)).data.find((a) => a.attributes.bundleId === bundleId);
  if (!app) throw new Error(`This key can't see an app called ${bundleId}`);
  console.log(`${app.attributes.name} (${bundleId})${create || draft ? '' : ': only looking, nothing will change'}\n`);
  let detail = await get(`/v1/apps/${app.id}/gameCenterDetail`, true).then((r) => r && r.data);
  if (!detail && create) detail = await post('/v1/gameCenterDetails', 'gameCenterDetails', {}, { app: to('apps', app.id) });
  if (draft) {
    if (!detail) throw new Error('Nothing has been created yet. Run this with --create first.');
    await addToDraft(app, detail);
    process.exit(0);
  }
  for (const [kind, items, list] of [['leaderboard', leaderboards, 'gameCenterLeaderboardsV2'], ['achievement', achievements, 'gameCenterAchievementsV2']]) {
    const existing = detail ? await all(`/v1/gameCenterDetails/${detail.id}/${list}?limit=200`) : [];
    for (const item of items) console.log(`${kind.padEnd(12)} ${item.name.padEnd(30)} ${(await setUp(kind, item, existing, detail && detail.id)).join(', ')}`);
  }
  console.log(create ? '\nDone. Check them in App Store Connect, under Game Center.' : '\nTo create them: node scripts/game-center-setup.mjs --create');
} catch (e) {
  console.error(`\nStopped: ${e.message}\nIt's safe to run this again. It carries on from here.`);
  process.exitCode = 1;
}

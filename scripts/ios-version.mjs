// Gets the Xcode project ready to upload to Apple. Runs in `npm run ios:release`.
//
// - Build number: Apple refuses an upload whose build number it has already seen,
//   so each release build gets the current UTC time (202612161730), which only goes up.
// - Version: the one players see, from "appVersion" in games.json.
// - Export compliance: the app has no encryption of its own, and saying so here
//   stops App Store Connect asking about it after every upload.
import fs from 'node:fs';

const project = 'ios/App/App.xcodeproj/project.pbxproj';
const plist = 'ios/App/App/Info.plist';
if (!fs.existsSync(project)) {
  console.error('ios-version: no ios/ project yet (run `npx cap add ios` first)');
  process.exit(1);
}

const { appVersion } = JSON.parse(fs.readFileSync('games.json', 'utf8'));
if (!/^\d+\.\d+(\.\d+)?$/.test(appVersion || '')) throw new Error('games.json needs an "appVersion" such as "1.0"');
const build = new Date().toISOString().replace(/\D/g, '').slice(0, 12);

let p = fs.readFileSync(project, 'utf8');
for (const [key, value] of [['CURRENT_PROJECT_VERSION', build], ['MARKETING_VERSION', appVersion]]) {
  const line = new RegExp(`${key} = [^;]+;`, 'g');
  if (!line.test(p)) throw new Error(`ios-version: ${key} is missing from the Xcode project`);
  p = p.replace(line, `${key} = ${value};`);
}
fs.writeFileSync(project, p);

let info = fs.readFileSync(plist, 'utf8');
const flag = 'ITSAppUsesNonExemptEncryption';
info = info.includes(flag)
  ? info.replace(new RegExp(`(<key>${flag}</key>\\s*)<(true|false)/>`), '$1<false/>')
  : info.replace(/<\/dict>\s*<\/plist>\s*$/, `\t<key>${flag}</key>\n\t<false/>\n</dict>\n</plist>\n`);
if (!new RegExp(`<key>${flag}</key>\\s*<false/>`).test(info)) throw new Error('ios-version: could not update Info.plist');
fs.writeFileSync(plist, info);
console.log(`ios-version: version ${appVersion}, build ${build}`);

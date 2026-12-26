// Gets the Android project ready to upload to Google Play. Runs in `npm run android:release`.
//
// - Version code: Google refuses an upload whose code it has already seen, so each
//   release build gets the current time in minutes, which only goes up.
// - Version: the one players see, from "appVersion" in games.json.
import fs from 'node:fs';

const file = 'android/app/build.gradle';
const { appVersion } = JSON.parse(fs.readFileSync('games.json', 'utf8'));
if (!/^\d+\.\d+(\.\d+)?$/.test(appVersion || '')) throw new Error('games.json needs an "appVersion" such as "1.0"');
const code = Math.floor(Date.now() / 60000);

let g = fs.readFileSync(file, 'utf8');
for (const [line, value] of [[/versionCode \d+/, `versionCode ${code}`], [/versionName "[^"]*"/, `versionName "${appVersion}"`]]) {
  if (!line.test(g)) throw new Error(`android-version: ${line} is missing from ${file}`);
  g = g.replace(line, value);
}
fs.writeFileSync(file, g);
console.log(`android-version: version ${appVersion}, code ${code}`);

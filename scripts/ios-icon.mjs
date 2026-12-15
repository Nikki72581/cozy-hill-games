// Puts resources/icon-1024.png into the Xcode project as the app icon.
// Runs after `cap sync ios` (see package.json "ios"). Safe to run again.
import { existsSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs';

const src = 'resources/icon-1024.png';
const set = 'ios/App/App/Assets.xcassets/AppIcon.appiconset';
if (!existsSync('ios/App')) { console.log('ios-icon: no ios/ project yet (run `npx cap add ios` first)'); process.exit(0); }
mkdirSync(set, { recursive: true });
copyFileSync(src, `${set}/AppIcon-1024.png`);
writeFileSync(`${set}/Contents.json`, JSON.stringify({
  images: [{ filename: 'AppIcon-1024.png', idiom: 'universal', platform: 'ios', size: '1024x1024' }],
  info: { author: 'xcode', version: 1 },
}, null, 2) + '\n');
console.log('ios-icon: app icon updated');

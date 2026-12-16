// Puts resources/icon-1024.png into the Xcode project as the app icon, and gives
// the launch screen a light and a dark version that match the home screen.
// Runs after `cap sync ios` (see package.json "ios"). Safe to run again.
import { existsSync, mkdirSync, copyFileSync, writeFileSync, rmSync } from 'node:fs';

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

// The launch screen: plain paper, light or dark to match the phone. Replaces
// Capacitor's stock picture (white, with its logo). A picture of your own, under
// any other file name, is left alone.
const splash = 'ios/App/App/Assets.xcassets/Splash.imageset';
const stock = ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png'];
const ours = ['splash-light.png', 'splash-dark.png'];
if ([...stock, ...ours].some((f) => existsSync(`${splash}/${f}`))) {
  for (const f of ours) copyFileSync(`resources/${f}`, `${splash}/${f}`);
  writeFileSync(`${splash}/Contents.json`, JSON.stringify({
    images: [
      { filename: ours[0], idiom: 'universal' },
      { appearances: [{ appearance: 'luminosity', value: 'dark' }], filename: ours[1], idiom: 'universal' },
    ],
    info: { author: 'xcode', version: 1 },
  }, null, 2) + '\n');
  for (const f of stock) rmSync(`${splash}/${f}`, { force: true });
  console.log('ios-icon: launch screen updated (light and dark)');
}

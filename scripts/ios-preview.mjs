// Turns the Xcode project into a separate test app, "Cozy Hill 2.0", that sits beside
// the real one on a phone with its own progress. Runs in `npm run ios:design-preview`.
//
// Never upload it to Apple. It changes files in ios/, so use a separate copy of the
// repo for it (README, "Try 2.0 on an iPhone").
import fs from 'node:fs';

const change = (file, pairs) => {
  let text = fs.readFileSync(file, 'utf8');
  for (const [from, to, already] of pairs) {
    if (from.test(text)) text = text.replace(from, to);
    else if (!text.includes(already)) throw new Error(`ios-preview: could not find ${from} in ${file}`);
  }
  fs.writeFileSync(file, text);
};
change('ios/App/App.xcodeproj/project.pbxproj', [
  [/PRODUCT_BUNDLE_IDENTIFIER = com\.cozyhillgames\.app;/g, 'PRODUCT_BUNDLE_IDENTIFIER = com.cozyhillgames.preview;', 'com.cozyhillgames.preview'],
  [/MARKETING_VERSION = [^;]+;/g, 'MARKETING_VERSION = 2.0;', 'MARKETING_VERSION = 2.0;'],
  [/[ \t]*CODE_SIGN_ENTITLEMENTS = [^;]+;\n/g, '', 'com.cozyhillgames.preview'], // Game Center belongs to the real app
]);
change('ios/App/App/Info.plist', [
  [/(<key>CFBundleDisplayName<\/key>\s*)<string>[^<]*<\/string>/, '$1<string>Cozy Hill 2.0</string>', 'Cozy Hill 2.0'],
]);
console.log('ios-preview: this is now the separate test app, "Cozy Hill 2.0"');

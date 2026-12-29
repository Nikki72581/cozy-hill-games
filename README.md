# Cozy Hill Games

A collection of ad-free relaxing games in one iPhone and iPad app: Untangle, Spheresweeper, Sandfall, Pour and Kindred.

Every game is free to play up to a set number of levels. One purchase, **Unlock everything**, opens every level of every game, including games added later. It is a lifetime unlock: $3.99, paid once.

Each game stays in its own repository and keeps deploying to its own website. This repository is the app around them: the home screen, the paywall, and the script that gathers the games into the app.

## How it fits together
| Path | What it is |
|---|---|
| `games.json` | The games in the app (order, name, tagline, repository) and the number of free levels |
| `app/` | The home screen, paywall and settings (`index.html`, `home.js`, `style.css`) and `cozy.js` |
| `app/cozy.js` | The bridge every game loads inside the app: free levels, the purchase, progress, going home |
| `scripts/pin.mjs` | Records which version of each game goes into a release |
| `scripts/build.mjs` | Fetches each game, builds it if it needs building, and puts it all in `www/` |
| `capacitor.config.json` | The native app settings (bundle ID `com.cozyhillgames.app`, name "Cozy Hill") |
| `ios/` | The Xcode project |
| `android/` | The Android Studio project (not released yet, #29) |
| `resources/icon-1024.png` | The App Store icon |
| `counts/setup.sql` | The database table behind the play counts |
| `app/problems.js`, `app/problems-worker.js` | Notice errors, freezes and sudden closes, and report them |
| `problems/setup.sql` | The database table behind the problem reports |
| `scripts/where.mjs` | Turns a place in a problem report into a file and line in the game's code |
| `store/` | The App Store listing text and screenshots |
| `website/` | The cozyhillgames.com home, privacy and support pages (Vercel project `cozy-hill-website`, Root Directory `website`). Not part of the app |

`www/` and `.games-src/` are made by the build and not saved in git.

### What the build changes in each game
Only the app's copy changes; the game repositories don't.
- Adds `problems.js` first of all, so errors while a game is loading are caught too.
- Adds `cozy.js` before the game's own scripts, so the game can ask `window.Cozy` whether a level is free.
- Leaves out the web-only parts: the service worker, the install button and the "More games" pointer.
- Turns the menu's **More games** button into **All games**, which goes back to the home screen.
- Points the Google Fonts links at bundled copies, so the app looks right offline.
- Makes `/icons/...` style addresses relative, since each game lives in its own folder.

## The bridge: what a game calls
`window.Cozy` exists only inside the app, so a game always checks for it first. Each game calls it in two places:

```js
// As play is about to start (the menu closes, or the next level loads).
// Opens the paywall and returns false for a level that isn't free.
if (window.Cozy && !Cozy.gate(level, mode, tier)) return;

// When a level is finished, for the home screen's progress
if (window.Cozy) Cozy.levelDone(level, { mode });
```

### What's free
| Mode | Free |
|---|---|
| Challenge, Zen, Sandfall's Journey | The first 20 levels (scenes), set by `freeLevels` in `games.json` |
| Daily | Always |
| Practice | The Easy tier |

Playing offline and progress saved on the device are free too. Cloud sync will be part of the unlock once it is built; the paywall lists it only then.

Levels count from 1. The check happens only as play starts, so a player who is past the free levels can still open the game, use its menu, and switch to the daily puzzle or easy practice.

## Run it in a browser
```
npm install
npm run build        # fetches the latest of every game
npm run serve        # http://localhost:5190
```
`npm run build:offline` rebuilds from the copies already fetched.

## Release builds
Everyday builds take the newest version of every game. A build for TestFlight or the App Store uses the exact versions recorded as `release` in `games.json`, so a half-finished change in one game can't slip in.

```
npm run pin                # record the newest version of every game
npm run pin -- untangle    # or only the games you name
npm run ios:release        # builds those exact versions and opens Xcode
```
`npm run pin` only changes `games.json`. Commit that change, so each release has a record of what went into it. `npm run build:release` makes the same build without opening Xcode.

`npm run ios:release` also gives the Xcode project a new build number (the UTC time, so it always goes up), sets the version players see from `appVersion` in `games.json`, and answers Apple's encryption question. Raise `appVersion` for each App Store update.

### Uploading to TestFlight or the App Store
1. Run `npm run ios:release`.
2. In Xcode, choose **Any iOS Device (arm64)** at the top, not your own phone.
3. **Product › Archive**.
4. In the window that opens: **Distribute App › App Store Connect**, then follow the steps to upload.

The listing text, purchase details and screenshots are in `store/`.

In the iPhone app the purchase is Apple's real in-app purchase (StoreKit, through `@capgo/native-purchases`), product `com.cozyhillgames.app.unlock` (non-consumable, Family Sharing on). Ownership is checked with Apple each time the home screen opens. In a browser it is a test stand-in that saves a flag on this device, and Settings has **Reset test purchase**.

### Testing the purchase in Xcode (no Apple account or money needed)

`resources/CozyHill.storekit` is a local copy of the product that Xcode uses instead of the App Store.

1. In Xcode, drag `resources/CozyHill.storekit` into the **App** folder in the left sidebar. In the dialog, untick "Copy items if needed" and untick the App target (it is a test file, not part of the app).
2. **Product › Scheme › Edit Scheme… › Run › Options › StoreKit Configuration**: choose `CozyHill.storekit`.
3. Run on your phone or the simulator. Buying shows Apple's real purchase sheet marked [Environment: Xcode], and charges nothing.
4. To buy again, open **Debug › StoreKit › Manage Transactions…** and delete the purchase, then reopen the app.

Ask to Buy, refunds and failures can be tried from the same Manage Transactions window and the .storekit file's Editor menu.

### Haptics

The games already ask for vibration through `navigator.vibrate`. In the app, `cozy.js` supplies it and plays each pattern on the iPhone's haptics (`@capacitor/haptics`), so the games need no changes.

## Run it on your iPhone (on your Mac)
Needs Xcode and Node 24 or newer (`node -v`; install from nodejs.org if older).

First time only:
```
git clone https://github.com/Nikki72581/cozy-hill-games
cd cozy-hill-games
npm install
```

Then, whenever the games or the app change:
```
npm run ios          # builds, copies into the iOS project, opens Xcode
```

The Xcode project is in `ios/` and saved in git, so changes made in Xcode (signing, capabilities, version numbers) need committing. The games inside it are copied in by the build and aren't saved.

In Xcode:
1. Select **App** in the left sidebar, then **Signing & Capabilities**, and choose your team (your Apple Developer account).
2. Plug in your iPhone (or pick a simulator) at the top, and press **Run** (▶).
3. The icon and the launch screen are put into Xcode for you by `npm run ios` (from `resources/`).

### Light and dark
The home screen, paywall, settings and launch screen follow the phone's light or dark setting, including when it changes while the app is open. The colors are in `app/style.css`. `capacitor.config.json` has no `backgroundColor` on purpose: it takes only one fixed color, which would flash light between screens in dark mode. Each game also follows the phone unless the player picks light or dark in that game.

### Play counts
The app adds up how often each game is opened, each mode is started, each level is finished and the unlock screen is seen, and sends the totals to Supabase (`counts` in `games.json`; the key there is meant to be public). The websites don't: they use Vercel Web Analytics.

- **Set up once:** run `counts/setup.sql` in Supabase's SQL Editor.
- **See the numbers:** in Supabase's Table Editor, open `plays_by_game`, `plays_by_mode`, `plays_by_level` or `plays_by_day`.
- **What they can't show:** how many different people play, because nothing says who or which device. App Store Connect shows active devices and sales.
- **Your own testing counts too.** Turn off **Share play counts and problem reports** in Settings on phones you test with.
- `npm test` checks the counting.

### Try 2.0 on an iPhone
`npm run ios:design-preview` makes a separate app, **Cozy Hill 2.0**, from the versions in `games.design-preview.json`. It sits beside the real app and has its own progress. The unlock is a free stand-in, Game Center is off, and it sends no play counts or problem reports. It changes files in `ios/`, so keep it in its own copy of this repo, and never upload it to Apple.

### Problem reports
The app notices errors, freezes (5 seconds or more) and possible sudden closes, and sends them to the same Supabase database. The same switch and note cover them and the play counts. How it works is explained at the top of `app/problems.js`.

- **Set up once:** run `problems/setup.sql` in Supabase's SQL Editor. Until then, reports wait on people's devices.
- **Where to look:**
  - *Errors and freezes in the games:* Supabase, **Table Editor**. Start with `problems_common`, then `problems_by_version` and `problems_by_game`. Everything is in `problem_reports`.
  - *Crashes in the iPhone app itself:* Xcode, **Window › Organizer**, Cozy Hill Games, **Crashes** and **Hangs**.
  - *Crashes in the Android app itself:* Play Console, **Monitor and improve › Android vitals**.
- **"Possibly closed suddenly" is a guess.** Closing the app by hand can look the same, so watch for it going up in a new version, not for single ones.
- **Where in the code:** Untangle and Spheresweeper are squeezed into one line for the app. Check out the release, run `npm run build:release`, then `npm run where -- untangle "assets/index-Bx1.js:1:2345"`.
- **Try it on a phone:** test builds have **Error**, **Freeze** and **Sudden close** buttons in Settings. On an iPhone, `npm run ios` and run it from Xcode. On Android, install `cozy-hill-android-test-app` from GitHub. Builds for the stores never have them.
- **Emptying test reports:** in the SQL Editor, `delete from public.problem_reports where version = '1.3';` before 1.3 is out.
- `npm test` checks the rules.

### Apple's automatic build (Xcode Cloud)
Each merge to `main` starts a build on Apple's servers. `ios/App/ci_scripts/ci_post_clone.sh` runs there first: it installs Node, then builds the games from the versions recorded in `games.json`. The result shows as a check on the commit in GitHub.

## Android
The same home screen and games, in an Android project. Not on Google Play yet (#29).

- **Try it without a Mac or Android Studio:** each pull request that touches the app is built on GitHub (`.github/workflows/android.yml`) and opened on an emulated phone. On the run's page, under **Artifacts**, `cozy-hill-android-test-app` is an app you can install on an Android phone, and `android-screenshots` shows every game.
- **On your Mac:** `npm run android` builds, copies into the Android project and opens Android Studio.
- **For Google Play:** the steps, the listing and the form answers are in `store/google-play.md`. GitHub builds the file to upload. On your Mac, `npm run android:release` uses the recorded game versions, and sets the version and a new version code.

What differs from the iPhone app:
- **The purchase** goes through Google Play, with the same product ID. Google also reports purchases that haven't been paid for yet, and those don't unlock anything until they are (`tests/android.test.mjs`).
- **Back** goes from a game to the home screen, closes an open sheet, and leaves the app from the home screen (`Cozy.back`).
- **Wording:** mark text for one shop only with `data-shop="ios"` or `data-shop="android"`. In code, use `Cozy.shop`.
- **Backups:** Google's cloud backup is off, so the privacy page stays true (progress is only on the device, and deleting the app deletes it).
- **Play counts** go to the same totals as the iPhone app, with nothing to tell the two apart.

## Still to do
- [x] Each game checks `Cozy.gate` as play starts and calls `Cozy.levelDone` after a level
- [x] What's free in each mode (table above)
- [x] Untangle's daily card on the home screen opens straight into the daily puzzle
- [x] In-app purchase "Unlock everything" (StoreKit, local testing)
- [ ] Create the product in App Store Connect once the membership is active
- [x] Haptics
- [ ] Progress sync with player accounts (#24, #25), Game Center
- [x] Privacy page contact email (`app/privacy.html`)
- [x] Release builds from fixed versions of each game

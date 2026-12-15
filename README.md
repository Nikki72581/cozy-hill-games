# Cozy Hill Games

A collection of ad-free relaxing games in one iPhone and iPad app: Sandfall, Untangle, Pour, Kindred and Spheresweeper.

Every game is free to play up to a set number of levels. One purchase, **Unlock everything**, opens every level of every game, including games added later.

Each game stays in its own repository and keeps deploying to its own website. This repository is the app around them: the home screen, the paywall, and the script that gathers the games into the app.

## How it fits together
| Path | What it is |
|---|---|
| `games.json` | The games in the app (order, name, tagline, repository) and the number of free levels |
| `app/` | The home screen, paywall and settings (`index.html`, `home.js`, `style.css`) and `cozy.js` |
| `app/cozy.js` | The bridge every game loads inside the app: free levels, the purchase, progress, going home |
| `scripts/build.mjs` | Fetches each game, builds it if it needs building, and puts it all in `www/` |
| `capacitor.config.json` | The native app settings (bundle ID `com.cozyhillgames.app`, name "Cozy Hill") |
| `resources/icon-1024.png` | The App Store icon |

`www/` and `.games-src/` are made by the build and not saved in git.

### What the build changes in each game
Only the app's copy changes; the game repositories don't.
- Adds `cozy.js` before the game's own scripts, so the game can ask `window.Cozy` whether a level is free.
- Leaves out the web-only parts: the service worker, the install button and the "More games" pointer.
- Turns the menu's **More games** button into **All games**, which goes back to the home screen.
- Points the Google Fonts links at bundled copies, so the app looks right offline.
- Makes `/icons/...` style addresses relative, since each game lives in its own folder.

## The bridge: what a game calls
`window.Cozy` exists only inside the app, so a game always checks for it first:

```js
// Before starting a level (levels count from 1; the daily puzzle is always free)
if (window.Cozy && !Cozy.canPlay(level, mode)) { Cozy.showPaywall(level, mode); return; }

// When a level is finished, for the home screen's progress
if (window.Cozy) Cozy.levelDone(level, { mode, stars });
```

## Run it in a browser
```
npm install
npm run build        # fetches the latest of every game
npm run serve        # http://localhost:5190
```
`npm run build:offline` rebuilds from the copies already fetched.

The purchase is a **test stand-in** for now: "Unlock" just saves a flag on this device, and Settings has **Reset test purchase**. The App Store version swaps in RevenueCat inside `Cozy.store` in `app/cozy.js`; nothing else changes.

## Run it on your iPhone (on your Mac)
Needs Xcode and Node 24 or newer (`node -v`; install from nodejs.org if older).

First time only:
```
git clone https://github.com/Nikki72581/cozy-hill-games
cd cozy-hill-games
npm install
npm run build
npx cap add ios
```

Then, whenever the games or the app change:
```
npm run ios          # builds, copies into the iOS project, opens Xcode
```

In Xcode:
1. Select **App** in the left sidebar, then **Signing & Capabilities**, and choose your team (your Apple Developer account).
2. Plug in your iPhone (or pick a simulator) at the top, and press **Run** (▶).
3. For the icon: open **App > Assets > AppIcon** and drop in `resources/icon-1024.png`.

## Still to do
- [ ] Each game checks `Cozy.canPlay` before a level and calls `Cozy.levelDone` after one
- [ ] Decide what's free in the Zen and Practice modes (Challenge: first 20 levels; Daily: always free)
- [ ] Kindred's daily card on the home screen opens straight into the daily deck
- [ ] RevenueCat and the App Store product "Unlock everything"
- [ ] Haptics, iCloud progress sync, Game Center
- [ ] Privacy page contact email (`app/privacy.html`)

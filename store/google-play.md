# Google Play listing and first upload

Text and answers for Play Console (#29). Change anything here first, then paste it in. The App Store version is in `listing.md`.

**Status:** 1.2 has been live since Dec 29, 2026. Google Play most likely skips 1.3, so the next version here is 2.0.

## Store listing
| Field | Text | Limit |
|---|---|---|
| App name | Cozy Hill Games | 30 |
| Short description | Five calm puzzle games in one place, with no ads and no account | 80 |
| Category | Game, Puzzle | |
| Email | support@cozyhillgames.com | |
| Website | https://cozyhillgames.com | |
| Privacy policy | https://cozyhillgames.com/privacy | |
| Countries | Everywhere except the EU and mainland China | |

Graphics are in `store/google-play`: `icon-512.png`, `feature-1024x500.png` and six phone screenshots in `phone`, in upload order. The screenshots are the app's own pages at phone size with a caption added, not photos of a real phone.

### Full description (4000)
Little games for a quieter world.

Cozy Hill is five calm puzzle games in one app. There are no ads and no account, and everything plays offline.

UNTANGLE
Turn the cube and slide each arrow free. Find the one with a clear path, and the tangle slowly opens up.

SPHERESWEEPER
A turning world of hexagons and hidden mines. Every board can be solved by logic, so you never have to guess.

SANDFALL
Send the right carts and watch a landscape of colored sand pour away, grain by grain.

POUR
Sort the colors, bottle by bottle, until each one holds a single color.

KINDRED
A gentle word solitaire. Gather the words that belong together.

PLAY YOUR WAY
• A daily puzzle in every game
• Practice at the level you like
• Hints and undo when you want them
• Light and dark themes

FREE TO PLAY
The first 20 levels of every game are free. Daily puzzles and Easy practice are always free.

UNLOCK EVERYTHING
One in-app purchase opens every level of every game, including games we add later. You pay once, and there is no subscription.

## Release notes for 1.3 (500)
Not used on Google Play, because Android goes from 1.2 to 2.0. Android players will get these in 2.0, so work them into its release notes.

Paste into **Release notes** when creating the release, between the `<en-US>` tags. Game Center is left out because it's only on iPhone and iPad.

A few gentle reasons to come back, only if you want them.

• Daily reminders: a nudge at a time you choose, once a day at most, and never if you've already played
• New to you: the home screen marks games you haven't opened, and can suggest one once a week
• Report a problem: a quick way to write to us, in Settings
• Spheresweeper: an easier first level
• Cozy Hill can now tell us about errors and freezes so we can fix them. We never know who you are, and we ask first

Thank you for playing!

## App content answers
Agreed by Nicole and saved in Play Console, Dec 25, 2026. If the app changes, check these again. The content rating answers No to gambling and alcohol: Kindred only has "Poker" and "Blackjack" as card game names and "Rum Raisin" as an ice cream.

| Section | Answer |
|---|---|
| Sign in details | **Yes, part of the app is restricted.** Nothing needs a sign-in, but Google also counts paid content, and we have the unlock. Reviewers get in with the code below |
| Ads | No ads |
| Content rating | Game. No violence, fear, sexual content, bad language, drugs or gambling. Players can't talk to each other or share their location. **Yes** to digital purchases |
| Target audience | 13 and over. Google's Families policy can still apply to younger teens in some countries, so keep the app free of ads and personal data, or check that policy first |
| Government, financial, health | No to all three |
| Advertising ID | Not used. Nothing in the app's code or libraries asks for it. |

**Data safety** (matches what we tell Apple)

| Question | Answer |
|---|---|
| Collects or shares data? | Yes, because of play counts |
| Which data? | App activity › App interactions only |
| Collected or shared? | Collected. Not shared: Supabase only stores it for us |
| Kept, or used once and dropped? | Kept |
| Required or optional? | Optional: the app asks first, and Settings has a switch |
| Why? | Analytics |
| Encrypted on the way? | Yes |
| Can people ask for it to be deleted? | No. The counts are totals, with nothing to say whose they were |

**From version 2.0, add the problem reports.** They were built for 1.3, which Google Play skips. Update the form before 2.0 goes live:

| Question | Answer |
|---|---|
| Which data? | Also **App info and performance › Crash logs** and **Diagnostics** |
| Collected or shared? | Collected. Not shared |
| Kept, or used once and dropped? | Kept, for 90 days |
| Required or optional? | Optional: the same note and switch as play counts |
| Why? | Analytics (Google's wording includes diagnosing and fixing bugs and crashes) |
| Can people ask for it to be deleted? | No. Nothing says whose a report was, and they're deleted after 90 days |

### For Google's reviewers
The code itself is not in this repo. Nicole has it. Under **Sign in details › Yes › Add details**, leave the username and password empty and paste this into **Additional guidance**, with the code filled in:

> No account or sign-in is needed. One in-app purchase, "Unlock everything", opens levels past 20 in each game. To review them without buying: on the home screen, tap the gear (Settings), tap "App review", type the code [CODE] and tap Enter. Every level of every game opens. The code can be used any number of times, anywhere, and doesn't expire.

The code works from the first build made after Dec 25, 2026. To replace it, put the SHA-256 of a new code (capital letters and digits only, no dashes) in `reviewCodeHash` in `games.json`, and release an update.

## The unlock
In **Monetize with Play**, once a first upload is in. Google needs to see an app that can take payments before it lets you add one.

| Field | Text |
|---|---|
| Product ID | `com.cozyhillgames.app.unlock` (permanent) |
| Name | Unlock everything |
| Description | Every level, every game, and all new games. |
| Price | $3.99 (US) |

## Uploading a version
**1. One time only: make the signing key.** It proves updates come from you. In **Terminal** on your Mac (any folder):

```
java -version
```

If it says Java isn't installed, run `brew install --cask temurin`, then open a new Terminal window. Then:

```
keytool -genkeypair -v -keystore ~/cozy-hill-upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
```

It asks for a new password, then your name and business. Save the password and a copy of `cozy-hill-upload.jks` in your password manager. Never put either in GitHub or in a chat.

**2. Get the file.** Sign in to GitHub first, because files can't be downloaded signed out. On the pull request's or `main`'s latest **Android** run on GitHub, open **Summary**, scroll down to **Artifacts**, and download `cozy-hill-android-upload`. The file is good if **build** is green, even if **emulator** is red.

**3. Sign it.** In **Terminal**:

```
cd ~/Downloads
ls -d cozy-hill-android-upload*
```

If that shows a `.zip`, run `unzip -o cozy-hill-android-upload.zip -d cozy-hill-android-upload`. Then:

```
jarsigner -keystore ~/cozy-hill-upload.jks -sigalg SHA256withRSA -digestalg SHA-256 -signedjar ~/Downloads/cozy-hill-signed.aab ~/Downloads/cozy-hill-android-upload/app-release.aab upload
```

It should end with `jar signed.` A warning that the certificate is self-signed is normal.

**4. Upload it.** In Play Console: **Test and release › Testing › Internal testing › Create new release**, then add `cozy-hill-signed.aab` from Downloads.

Every upload needs a newer version code, which each GitHub run sets by itself.

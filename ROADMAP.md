# Cozy Hill roadmap

What we're doing now, next and later, and what we've already decided. Updated Dec 30, 2026.

Issues and release milestones are in Linear, which has the up-to-date list for each release. The issue links below open the closed GitHub copies ([how we plan](#how-we-plan)).

## Released
- **The web games stop at level 20** and point players to the app, Dec 29, 2026
- **Android** on [Google Play](https://play.google.com/store/apps/details?id=com.cozyhillgames.app), Dec 29, 2026: the main part of the 1.2 milestone
- **1.1** on the App Store, Dec 25, 2026
- **1.0** on the App Store, Dec 19, 2026

## Now: 1.3, on iPhone, iPad and Mac
Submitted to Apple on Dec 29, 2026, and waiting for review. It goes live by itself once approved. What's in it:
1. Daily puzzle reminders. Tested on Nicole's iPhone
2. Game Center: four leaderboards and 22 achievements, submitted with the app. Tested on Nicole's iPhone
3. Suggesting games a player hasn't tried yet. Not recorded as tested on a phone
4. Problem reports. Tested on Nicole's iPhone, with the reports arriving in the database
5. Spheresweeper's easier level 1, already on the web. Not tested on a phone

**Google Play stays on 1.2** and goes straight to 2.0, which brings all of this except Game Center to Android. Before 2.0 goes to Google: try reminders, game suggestions and problem reports on a real Android phone, and update the Data safety form (`store/google-play.md`).

## Being planned
- [#61](https://github.com/Nikki72581/cozy-hill-games/issues/61) Modern graphics for all five games, in the style of [Pour's new Garden theme](https://github.com/Nikki72581/pour/pull/13). Pour goes first. This is version 2.0. Collected on the `graphics-refresh` branches and released together, on the web and in the app. The artwork is finished in all five games; the menus, home page and icons are next ([#91](https://github.com/Nikki72581/cozy-hill-games/issues/91))

## Later
- [#24](https://github.com/Nikki72581/cozy-hill-games/issues/24) Cloud sync and [#25](https://github.com/Nikki72581/cozy-hill-games/issues/25) web sign-in, built together as one piece
- [#66](https://github.com/Nikki72581/cozy-hill-games/issues/66) Challenge a friend to the daily, through Game Center. After #27

## Waiting on a decision from Nicole
- [pour#6](https://github.com/Nikki72581/pour/issues/6) Is Extreme too easy with the extra bottle?

## Decisions
Newest first. Add a dated line when something is decided. If a decision changes, add a new line and mark the old one as replaced.

| Date | Decision |
|---|---|
| Dec 30, 2026 | In 2.0, all five games have the same seven themes, in the same order: Classic Paper, Garden, Candy Shop, Woodland Cabin, Winter Frost, Zen Stone and Neon. Pour loses Twilight and opens in Classic Paper, and players who had Twilight move to Classic Paper with their progress kept. Untangle's Botanical Garden is called Garden. The live Pour stays as it is until 2.0. |
| Dec 29, 2026 | In 2.0, Untangle shows a zoom button on cubes whose squares are too small to tap comfortably (Expert and Extreme on a phone). One tap moves in close, another moves back out. |
| Dec 29, 2026 | In 2.0, Untangle's hint fades the other pieces back for about 3 seconds, so the free piece stands out without relying on color. |
| Dec 29, 2026 | In 2.0, Kindred's hint shows a steady ring when Reduce Motion is on. |
| Dec 29, 2026 | Sandfall 2.0 runs 1.5x faster in play, and the last five carts race home at hyper speed. Scenes stay as hard as before. |
| Dec 29, 2026 | In Sandfall 2.0, a partly full cart that goes back to the yard keeps its arrow on top of the sand. The sand colors, cart outlines and track stay as they are. |
| Dec 29, 2026 | In Kindred 2.0, a long word on an uncovered card splits onto two bigger lines, with a hyphen, instead of shrinking to stay on one. Covered cards keep one line. |
| Dec 29, 2026 | Pour's fix for Reduce Motion (a picked-up bottle that doesn't show as picked up) waits for 2.0, so 1.3 stays in Apple's review as it is. |
| Dec 29, 2026 | In Pour 2.0, the bottle you picked up gets a soft light behind it, with no outline. The optional color symbols get slightly bigger, and a heart replaces the hexagon. The liquid colors stay as they are. |
| Dec 29, 2026 | Untangle's arrows stand out through calmer cubes and small color changes fitted to each theme, plus slightly larger arrowheads on crowded cubes. Outlines around the arrows were tried and turned down. |
| Dec 29, 2026 | Google Play most likely skips 1.3. The next Android version is 2.0, released on both stores. |
| Dec 29, 2026 | Nicole's own Game Center scores stay on the leaderboards. |
| Dec 29, 2026 | Spheresweeper's easier level 1 goes into 1.3, instead of waiting for 2.0. |
| Dec 29, 2026 | Issues move from GitHub to Linear, for every game. GitHub is for code and pull requests. Replaces the Dec 24 choice of GitHub for planning. |
| Dec 27, 2026 | Menus, the app's home page, How to play and all the icons get new artwork in 2.0 too ([#91](https://github.com/Nikki72581/cozy-hill-games/issues/91)). The home page keeps its layout; the game menus get a new one. The app icon keeps its little house, in cut paper. The little square by the progress bar goes away; "All games" in the menu does its job. The website gets the same new game pictures, live with 2.0. |
| Dec 27, 2026 | Each new Kindred card back keeps the design of the one that's live today, rebuilt in real materials with more detail. |
| Dec 27, 2026 | Kindred's and Sandfall's Classic Paper keep a plain background, like the other games'. |
| Dec 27, 2026 | The website gets a public [timeline](website/TIMELINE.md), updated every week. |
| Dec 27, 2026 | Problem reports (errors, freezes and sudden closes) are part of 1.3 ([#73](https://github.com/Nikki72581/cozy-hill-games/issues/73)). One switch in Settings covers them and the play counts, and reports are kept for 90 days. |
| Dec 27, 2026 | Spheresweeper's Classic Paper keeps a plain background too. The study's notebook lines aren't used. |
| Dec 27, 2026 | Spheresweeper's level 1 is a 92-tile sphere with only a few mines, so it's easier to start. |
| Dec 27, 2026 | Untangle's arrows have the same shape in every theme: a slim strip with a plain rounded end, and no circle at the tail. Caterpillars are the exception. |
| Dec 27, 2026 | Untangle's Classic Paper stays close to the plain design that's live today, with a finer finish. The school notebook study isn't used. |
| Dec 26, 2026 | The new graphics for all five games go out together, so the web and the apps stay in step. Until then the work collects on a branch called `graphics-refresh`, not `main`. |
| Dec 26, 2026 | The new graphics follow Pour's Garden draft ([pour#13](https://github.com/Nikki72581/pour/pull/13)). Game graphics come first, before menus and icons. The Spheresweeper and Untangle design drafts were turned down. |
| Dec 26, 2026 | The new graphics ([#61](https://github.com/Nikki72581/cozy-hill-games/issues/61)) come after 1.3, as version 2.0. |
| Dec 26, 2026 | Reminders are off until the player says yes, once a day at most, scheduled by the phone itself, and never mention the unlock ([#64](https://github.com/Nikki72581/cozy-hill-games/issues/64)). |
| Dec 26, 2026 | Game Center has four leaderboards, none timed, and 22 achievements, as listed in [#27](https://github.com/Nikki72581/cozy-hill-games/issues/27). |
| Dec 26, 2026 | 1.3 is reminders, Game Center and game suggestions. |
| Dec 26, 2026 | No new themes in any game. Keep the ones we have, or combine similar ones. |
| Dec 26, 2026 | No extra color themes in the unlock for now. |
| Dec 26, 2026 | On the web, new players get Easy practice only. Harder practice is in the app. |
| Dec 26, 2026 | New web players stop at level 20 and are pointed to the App Store and Google Play, on computers too. |
| Dec 26, 2026 | Web players start again at level 1 in the app until cloud sync exists. |
| Dec 26, 2026 | When the web games stop at level 20, players in the EU and mainland China can keep going, because they can't get the app. |
| Dec 26, 2026 | Web players already past level 20 can keep playing. They see a note that the app is available to download. |
| Dec 26, 2026 | Google Play Games on PC is off for the app. |
| Dec 25, 2026 | On Google Play everywhere except the EU and mainland China for now, the same as the App Store. |
| Dec 25, 2026 | On Google Play the app is for ages 13 and over. |
| Dec 24, 2026 | Google Play uses an organization (business) developer account, which is set up. Google's 12-tester rule is for personal accounts. |
| Dec 24, 2026 | The home page keeps its current design. The [collection-first redesign](https://github.com/Nikki72581/cozy-hill-games/pull/41) was turned down. |
| Dec 24, 2026 | The app counts plays, starting with 1.1. The counts are anonymous totals in our Supabase database, on by default with an off switch in Settings. Apple requires asking first, so a one-time note does that. |
| Dec 24, 2026 | The Xcode project is saved in this repo, in `ios/`. |
| Dec 24, 2026 | Android on Google Play moves up to 1.2. |
| Dec 24, 2026 | Once Android is live, the web games stop at level 20 and players need the app to go on. |
| Dec 24, 2026 | Cloud sync and web sign-in wait until Later, and are built together. |
| Dec 24, 2026 | *Replaced Dec 29, 2026:* Plan in GitHub, not Linear. New issues for every game go in this repo, with a game label. |
| Dec 16, 2026 | The website and app lead with Untangle, then Spheresweeper, then the rest. |
| Dec 16, 2026 | On the App Store everywhere except the EU and mainland China for now. Family Sharing is on for the unlock. |
| Dec 15, 2026 | $3.99 lifetime unlock that includes all future games. No ads. |
| Dec 15, 2026 | Cloud sync uses player accounts, not iCloud. Accounts are never required. The database is Supabase. |
| Dec 15, 2026 | Using a hint rules out a Perfect, in every game. |
| Dec 15, 2026 | Keep a copy of the design from before the December refresh (the `before-refresh` branches). Don't delete those branches. |

## How the graphics refresh works
Merging to a game's `main` updates its website right away, but the apps wait for a new version. So the new graphics ([#61](https://github.com/Nikki72581/cozy-hill-games/issues/61)) stay off `main` until every game is ready.

- **Each repo uses the same branch name, `graphics-refresh`.** Create it from `main` when work on that game starts.
- **Graphics pull requests go into `graphics-refresh`,** never `main`.
- **Everything else still goes to `main`:** bug fixes, the level 20 limit and store updates. Then bring `main` into `graphics-refresh`, so the two don't drift apart.
- **To preview all five games together,** the `graphics-refresh` branch of this repo builds the app from the versions listed in `games.design-preview.json`. Update that list after each graphics merge. `games.json`, which real app releases use, isn't touched. The latest build is always at [preview.cozyhillgames.com](https://preview.cozyhillgames.com), behind a Vercel login.
- **On release day,** when Nicole says so: the new app versions are approved first, then each `graphics-refresh` is merged to `main`.

## How we plan
- **Issues live in Linear**, in the Cozy Hill team (`COZ`), project Cozy Hill Games. Nothing new is filed on GitHub. Every game's issues go there, with a label for the game and a priority: Urgent, High, Medium or Low (`P1` to `P4` before). Use no game label if it's about the app, the website or every game.
- **The GitHub issues linked on this page are closed copies.** Those still open on Dec 29, 2026 were moved to Linear and closed as "not planned" on GitHub. That doesn't mean the work was dropped. Each Linear issue links back to its original.
- **Milestones are app releases**, and they're in Linear too. Every game ships in one app, so a release covers them all. `Later` is for things we want but haven't scheduled.
- **No milestone** means it hasn't been planned yet.
- **Statuses:** In Review includes 2.0 work that's merged to `graphics-refresh` but not yet approved by Nicole on the preview. Waiting for Release means the work is finished but players don't have it yet. Done means they do.
- **Code changes still go in the game's own repo.** Link a pull request to its issue by writing `Part of COZ-123` in the description.
- **Vercel allows 100 builds a day**, across every project. Branches named `docs/…`, `roadmap-…` or `no-preview/…` don't build, and in the game repos neither does `graphics-refresh`. The website builds only from `main` and from branches named `website/…`.

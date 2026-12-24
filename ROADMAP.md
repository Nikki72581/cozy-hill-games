# Cozy Hill roadmap

What we're doing now, next and later, and what we've already decided. Updated Dec 24, 2026.

Details live in the linked issues. The [milestones](https://github.com/Nikki72581/cozy-hill-games/milestones) hold the up-to-date list for each release.

## Now: 1.1
- [#1](https://github.com/Nikki72581/cozy-hill-games/issues/1) Point More Games at the cozyhillgames.com addresses in all five games
- [sandfall#24](https://github.com/Nikki72581/sandfall/issues/24) Board flashes when you hold to speed up on an iPhone held upright
- [#44](https://github.com/Nikki72581/cozy-hill-games/issues/44) See which games and modes are played most in the app
- [#20](https://github.com/Nikki72581/cozy-hill-games/issues/20) TestFlight beta with a few friends

## Next: 1.2
- [#24](https://github.com/Nikki72581/cozy-hill-games/issues/24) Cloud sync between devices, part of the unlock
- [#26](https://github.com/Nikki72581/cozy-hill-games/issues/26) Extra color themes, part of the unlock

## Later
- [#25](https://github.com/Nikki72581/cozy-hill-games/issues/25) Optional sign-in for web players
- [#27](https://github.com/Nikki72581/cozy-hill-games/issues/27) Game Center achievements and a Kindred daily leaderboard
- [#29](https://github.com/Nikki72581/cozy-hill-games/issues/29) Android version for Google Play

## Waiting on a decision from Nicole
- [#28](https://github.com/Nikki72581/cozy-hill-games/issues/28) Should the web games get the 20-level free limit?
- [pour#6](https://github.com/Nikki72581/pour/issues/6) Is Extreme too easy with the extra bottle?
- [#24](https://github.com/Nikki72581/cozy-hill-games/issues/24) and [#25](https://github.com/Nikki72581/cozy-hill-games/issues/25): the notes on #24 say to build these together, but #25 is under Later. Move it to 1.2, or start with the app only?
- [#29](https://github.com/Nikki72581/cozy-hill-games/issues/29): the home page says Google Play is "coming soon". Move Android up, or soften the wording?
- Design previews: [home page](https://github.com/Nikki72581/cozy-hill-games/pull/41), [Pour Garden graphics](https://github.com/Nikki72581/pour/pull/13) and [the same graphics in the app](https://github.com/Nikki72581/cozy-hill-games/pull/43)

## Decisions
Newest first. Add a dated line when something is decided. If a decision changes, add a new line and mark the old one as replaced.

| Date | Decision |
|---|---|
| Dec 24, 2026 | Plan in GitHub, not Linear. New issues for every game go in this repo, with a game label. |
| Dec 16, 2026 | The website and app lead with Untangle, then Spheresweeper, then the rest. |
| Dec 16, 2026 | On the App Store everywhere except the EU and mainland China for now. Family Sharing is on for the unlock. |
| Dec 15, 2026 | $3.99 lifetime unlock that includes all future games. No ads. |
| Dec 15, 2026 | Cloud sync uses player accounts, not iCloud. Accounts are never required. The database is Supabase. |
| Dec 15, 2026 | Using a hint rules out a Perfect, in every game. |
| Dec 15, 2026 | Keep a copy of the design from before the December refresh (the `before-refresh` branches). Don't delete those branches. |

## How we plan
- **New issues go in this repo**, whichever game they're about, with a `game:` label and a priority from `P1` to `P4`. Use no game label if it's about the app, the website or every game.
- **Milestones are app releases.** Every game ships in one app, so a release covers them all. `Later` is for things we want but haven't scheduled.
- **No milestone** means it hasn't been planned yet.
- **Code changes still go in the game's own repo.** To close an issue here from a pull request there, write `Fixes Nikki72581/cozy-hill-games#123`.
- A few older issues are still in the game repos. They can stay there until they're done.

# App Store listing

Draft text for App Store Connect (#23). Change anything here first, then paste it in.

| Field | Text | Limit |
|---|---|---|
| Name | Cozy Hill Games | 30 |
| Subtitle | Calm puzzles, no ads | 30 |
| Keywords | `relaxing,brain,logic,arrow,color sort,sand,word solitaire,offline,daily,zen,quiet,minesweeper` | 100 |
| Primary category | Games: Puzzle, Casual | |
| Support URL | https://cozyhillgames.com/support | |
| Marketing URL | https://cozyhillgames.com | |
| Privacy policy URL | https://cozyhillgames.com/privacy | |
| Copyright | 2026, then the name on the developer account | |

## Promotional text (170)
Five quiet puzzle games in one place. No ads, no account, no hurry. Play a new daily puzzle, or pick up right where you left off.

## What's New in 1.3 (4000)
Paste into **What's New in This Version**, on the 1.3 page in App Store Connect.

A few gentle reasons to come back, and only if you want them.

DAILY REMINDERS
• Ask for a nudge when there's a new daily puzzle, at a time you choose. Once a day at most, and never if you've already played.

GAME CENTER
• Earn 22 achievements across the five games
• Compare scores on four leaderboards, with no timers on any of them
• It's optional. Nothing connects until you open it from the trophy on the home screen.

SPHERESWEEPER
• An easier first level: a bigger sphere with only a few mines

SOMETHING NEW TO YOU
• The home screen now marks the games you haven't opened yet
• If you like, we can suggest one to try, once a week at most

WHEN SOMETHING GOES WRONG
• Cozy Hill can now tell us about errors and freezes, so we can fix them. We never know who you are, and we ask first. One switch in Settings turns this and play counts on or off.
• Report a problem, in Settings, starts an email to us with the details filled in

Thank you for playing. If something feels off, or you have an idea, write to us at support@cozyhillgames.com.

## What's New in 1.1 (4000)
Paste into **What's New in This Version**.

Kindred has grown, and every game is a little steadier.

KINDRED
• Many more words, with nearly three times as many categories
• New picture groups, where you gather pictures instead of words
• A tidier table, with every card the same size
• Category cards can now rest on a word of their own kind while you wait for a slot

ALL FIVE GAMES
• The board stays still when the message below it changes, with no more flicker or jumping

PLAY COUNTS
• Cozy Hill can now count which games and levels get played, to help us decide what to make next. We never know who played, and you can say no, or turn it off in Settings at any time.

Thank you for playing. If something feels off, or you have an idea, write to us at support@cozyhillgames.com.

## Description (4000)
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
One in-app purchase opens every level of every game, including games we add later. You pay once, there is no subscription, and it works with Family Sharing.

## In-app purchase
| Field | Text | Limit |
|---|---|---|
| Type | Non-Consumable | |
| Reference name | Unlock everything | 64 |
| Product ID | `com.cozyhillgames.app.unlock` | |
| Display name | Unlock everything | 30 |
| Description | Every level, every game, and all new games. | 45 |
| Price | $3.99 (US) | |
| Family Sharing | On. Apple doesn't let this be turned off later | |

The first in-app purchase has to be submitted together with the first version of the app.

## App privacy
**From version 1.1, the answer changes** from "Data Not Collected". Change it in App Store Connect (your app, then App Privacy, then Edit) before 1.1 goes live. Version 1.0 really does collect nothing.

| Question | Answer |
|---|---|
| Do you collect data from this app? | Yes |
| Which data? | **Usage Data › Product Interaction** only |
| What is it used for? | **Analytics** |
| Is it linked to the user's identity? | **No** |
| Is it used for tracking? | **No** |

**From version 1.3, add the problem reports.** Do this before 1.3 goes live. Keep Product Interaction as it is, and add:

| Question | Answer |
|---|---|
| Which data? | **Diagnostics › Crash Data** and **Diagnostics › Other Diagnostic Data** |
| What is it used for? | **App Functionality** (Apple's own wording includes fixing crashes) |
| Is it linked to the user's identity? | **No** |
| Is it used for tracking? | **No** |

Update this and the privacy page again before accounts arrive in the app (#24).

## Notes for App Review
Cozy Hill Games is a collection of five original puzzle games that run on the device. No sign-in is needed.

On first opening, a note explains that the app counts which games, modes and levels are played, and sends reports of errors, freezes and sudden closes, and asks for permission. Neither says who the player is. Nothing is sent before the player agrees, everything works the same if they decline, and Settings has one switch for both, called "Share play counts and problem reports".

To find the in-app purchase: open the app, scroll to the end of the home screen and tap "Unlock everything". It also appears when level 21 of any game is reached. "Restore purchases" is in that window and in Settings.

The games work with no internet connection (try Airplane Mode) and use iPhone haptics.

## Screenshots
In `store/screenshots`, in upload order:
- `iphone-medium` (1206 × 2622): required
- `iphone-large` (1320 × 2868): recommended for the larger iPhones
- `ipad-13` (2064 × 2752): required, because the app runs on iPad

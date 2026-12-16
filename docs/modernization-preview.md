# Cozy Hill modernization preview

The six repos use branch `design/modernization-preview`. This shell branch redesigns home, daily card, game artwork, paywall, settings and typography, with an explicit build that selects the five exact preview commits. Existing games.json release pins are unchanged.

```sh
npm ci
npm run build:design-preview
npm run serve
```
Open http://localhost:5190 for the collection; for a native test, run `npx cap sync ios` after the preview build and open Xcode. The shell's existing web test purchase behavior remains in place; do not use this branch for App Store submission. No real purchase or native flow tested. Illustrations are original vector concepts, not screenshots; refine after gameplay visual approval.

## Shared direction
Manrope 450/550/650, sentence case, atmospheric ivory/teal, deliberate contrast, soft dimensional materials. Keep each theme's identity and all existing gameplay, native bridge, purchase and save behavior. Review every game and theme, mobile safe areas, font loading, offline, purchases/restores, reduced motion, and large text before release.

## Launch integration
The integrated browser build pins the five merged main revisions in games.design-preview.json. The original games.json App Store release pins remain unchanged until native validation. Website and app are built by separate Vercel projects from this repository.

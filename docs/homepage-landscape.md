# Homepage landscape review

The review branch starts at [Milestone 16, bb50302](https://github.com/johnvincentgalay/eClean/commit/bb50302ab08189d9dfbbeb6ba641856d97b4c473). The approved WebP is still missing. Keep this change in draft until the artwork has been verified.

## Browser captures

Each link shows the first 900 px of the homepage in Chromium with fictional activities. The fallback column shows what a visitor sees when the image fails to load. Final artwork captures are pending.

| Viewport | Milestone 16 | Solid mint fallback |
| --- | --- | --- |
| Desktop, 1440 px | [Before](screenshots/homepage-landscape/before/home-1440.png) | [Fallback](screenshots/homepage-landscape/fallback/home-1440.png) |
| Tablet, 768 px | [Before](screenshots/homepage-landscape/before/home-768.png) | [Fallback](screenshots/homepage-landscape/fallback/home-768.png) |
| Mobile, 390 px | [Before](screenshots/homepage-landscape/before/home-390.png) | [Fallback](screenshots/homepage-landscape/fallback/home-390.png) |

## What the checks cover

The public suite checks navigation, forms and activity details separately from image decoding at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 px. The image test requires a visible decorative image with an empty alt attribute, the approved local path and decoded dimensions of 1672 × 941.

Both hero links reached their existing destinations with keyboard input. The fallback kept the directory below the hero and fit all nine widths, including with doubled text size. Chromium at 200% browser zoom also fit a 1440 px window. Against the solid mint background, the heading colors have contrast ratios of 10.67:1 and 5.60:1. The description measures 7.14:1.

## Follow-up checks on 16 December 2026

A delayed image failure used to shift the activity directory up 118 px at a viewport width of 390 px. The mobile layout now reserves the same height below the links during loading and on failure. The reservation is 40% of the inner panel width, capped at 14rem. This leaves a blank mint area if the file cannot be decoded. The [new Playwright test](../browser/public.spec.mjs) caught the old behavior and passed after the change.

| Width in CSS pixels | Earlier upward shift | Current shift |
| --- | --- | --- |
| 320 | 90 px | 0 px |
| 390 | 118 px | 0 px |
| 430 | 134 px | 0 px |
| 720 | 250 px | 0 px |
| 768 and 1440 | 0 px | 0 px |

The default build passed a clean install, 54 unit tests and the high-severity audit with no reported vulnerabilities. All 18 functional public checks passed. The nine separate artwork checks still fail because the local WebP is absent. The desktop hero measured 1200 × 470 px at viewport widths of 1280, 1440 and 1920 px. The tablet hero measured 720 × 380 px at 768 px. None of the nine widths overflowed horizontally.

The isolated suite passed 18 tests. A focused follow-up on the revised CSS also verified guest navigation from **Host an activity** through sign-in into the event form and both links while signed in on a 390 px viewport. At 200% Chromium zoom, a 1440 px window had a 720 CSS pixel viewport, no horizontal overflow and two 44 px high actions. Axe reported no violations on that fallback view. These checks used fictional activities.

## Required before merge

Add the original file at `public/images/eclean-hero-landscape.webp`. Run `npm run build`, compare the built file with the original and check that the preview returns `image/webp`. The preview currently returns the HTML application shell with status 200, so checking the status alone would miss the failure.

Rerun the [public browser suite](release.md) and inspect the new screenshots at each width. Verify contrast across the text, the waterfall and sun on the right, and the river below the actions on small screens. Repeat the zoom check with the artwork loaded.

# 1.6.4: Progress polish, and the new App Store screenshots

Branch `v1.6.4` (head 4205c91), merged into main on 15 Dec 2026. A small release so the screenshots made for 1.6.3 can go live: Apple only takes new screenshots with a new version.

## What changed in the app

- Progress opens on the time range and the grade chart, then the stat tiles, the reports, Goals and Training load.
- With no active goal, the Goals card suggests up to three from the log: the next grade, sessions a week (from the last 8 weeks) and the closest active project. One tap adds one, with no date; Undo removes it.
- Nothing else changes: same data, same permissions, same privacy answers, same Pro features.

## Status: live on the App Store since 15 Dec 2026

1.6.4 (34) was submitted on 15 Dec 2026, approved the same day and released automatically (public record: 16 Dec 2026, 01:30 UTC).

1. Version 1.6.4 created in App Store Connect, build 34 attached.
2. Screenshots (below) uploaded for iPhone 6.3" (used for every iPhone size) and iPad 13"; What's New entered.
3. @dynomark_crew auto-accept was on for the review and is off again since the approval. One "NEW IN 1.6.4" line was added at the top of the review notes; the rest is as in 1.6.3.
4. Not done before submitting: a check of the TestFlight build on a phone (Progress order, add a suggested goal, Undo).

The promotional text was switched to the after-deadline version on 15 Dec, on both 1.6.3 and 1.6.4.

## What's New

APPROVED by you on 15 Dec 2026.

```
A clearer Progress screen, and goals that come from your own log.

• Progress now opens on your grade chart, with your numbers right below it.
• Goals suggested from your log: your next grade, your usual number of sessions a week and your closest project. One tap adds one, and you can still set your own.
```

## Screenshots (in this order)

From `store/screenshots-1.6.3/`: `ios-6.9` (iPhone 6.9"), `ios-6.3` (iPhone 6.3"), `ios-ipad-13` (iPad 13"), 10 each:

01-home, 02-log, 03-find, 04-match, 05-progress, 06-projects, 07-crew, 08-gyms, 09-goals, 10-exercises.

Regenerate: `OUTDIR=screenshots-1.6.3 APP_URL=http://localhost:5185/ SKIP_PLAY_ASSETS=1 node store/make-screenshots.mjs` with the `send-app-capture` preview running.

## Google Play

Android stays on 1.6.3 (versionCode 12). The Play listing already has the new set, with the older `05-progress`; the new one is in `play-phone` and `play-tablet-10` for when Android 1.6.4 goes out.

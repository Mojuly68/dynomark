# DYNOMARK 1.4: what's in it, and what's left before submitting

Branch `v1.4` (worktree `send-app-14`), started 29 Nov 2026 from `main` 14142af. MARKETING_VERSION 1.4. Not built, not submitted.

## In it
- **Edit workouts**: saved workouts can be edited (name, date, length, exercises, sets, order) or deleted with undo. Routines can be edited too.
- **Edit sessions**: gym, start and length; add or delete climbs in a finished session.
- **Start session** replaces Quick log on Home; while a session runs Home shows Log a climb and Finish.
- **Exercise guides**: all 16 exercises have a description, steps, a tip and an original moving drawing. Custom exercises can have their own description.
- **Grade systems** (Profile): routes in YDS, French, UIAA, Scandinavian or Australian; boulders in V or Font. Log data stays YDS/V; only labels change. The Apple Watch follows the setting.
- **Crew**: records on posts (share switch "Records and firsts"), a records and accomplishments card in the feed, records on a friend's page, optional home gym.
- **Friend suggestions**: opt-in, off by default. Needs `supabase/migrations/20261130000000_crew_suggestions.sql` (NOT RUN). Without it the app shows nothing.
- **Crew photos** (29 Nov, user's request): friends row with large avatars at the top of Crew; optional profile photo, accepted friends only, off until added. `20261130000100_crew_photos.sql` RUN 29 Nov; without it: initials, no setting.
- **Posted sessions** can be updated after editing (Update button).
- **Fixes**: rope posts show lime bars; milestones only for grades really sent; Repeat-last and report cards no longer cramped; session pages don't scroll sideways for free users; End on the watch records the time it was pressed; a forgotten session ends 10 minutes after the last climb.

## Before submitting
1. Merge with `wear-os` (it also edits `src/lib/watch.ts`, no overlapping lines). Wear app: send `at` with the `end` item; read `boulderLabels` / `routeLabels`.
2. Run the suggestions migration (user's OK), then test with two accounts that both opt in. Update the privacy policy and App Privacy text: home gym and the suggestion setting.
2b. Photos: migration run 29 Nov. App Privacy now needs **User Content > Photos or Videos** (linked, app functionality) and the privacy pages a line about crew photos (user's declarations).
3. TestFlight build from main after merging; test the watch grade labels and End on a real watch.
4. Auto-accept for @dynomark_crew is OFF: turn it on for review, or change the review notes.
5. Use **22 states + DC**, not 23 states, in the listing.

## What's New (draft)

```
Train smarter, and climb in your own grades.

• European grades: French, UIAA, Scandinavian or Australian for routes, Font for boulders. Switch in Profile anytime, past climbs included.
• Every exercise now has a moving drawing and simple steps.
• Edit your workouts, routines and sessions: add an exercise, fix a set, correct the time, or delete.
• Start session: one tap starts the clock.
• Crew: celebrate friends' records and accomplishments.
• Fixes for milestones, session times and Apple Watch.
```

## App Store Connect (29 Nov 2026)

Version 1.4 created and filled in, build 22 attached, saved, NOT submitted. Tested on phones: crew photos both ways, watch grades and End.
Turn auto-accept on for @dynomark_crew before submitting, off after approval. The text entered there is the final wording (the draft above is older).

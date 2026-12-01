# DYNOMARK 1.5, 1.6, 1.7: what's in each, and what's left

Built 30 Nov 2026. Branches, each on top of the last: `v1.5`, `v1.6`, `v1.7` (worktree `send-app-15`, local only, not pushed).
The web part is tested in the browser at 375 px. **No Swift has been compiled yet**: that happens on the first Codemagic build.

## 1.5 (gyms + three gaps closed)
- Worldwide gyms (see `gyms/README.md`).
- **Backup and restore** (Profile): one file, with or without photos and videos; restore replaces or adds what's missing; 7 daily copies on the device plus one before every restore, import or demo load; optional copy in the climber's own iCloud Drive (`CloudBackup.swift`, off by default, one file per device).
- **Real photos and videos** on climbs and projects, kept on the device; compare two attempts side by side (speed, own start points). Files nothing refers to are deleted after 30 days.
- **Import climbs** from a CSV: column matching, date order, grade systems, preview, no duplicates on a second import.
- Fix: the CSV export wrote evening climbs under the next day's date. Fix: Log page could be wider than a phone screen. New: a warning when the device can't save.

### Needs before a 1.5 build (Apple developer site)
1. App ID com.studiovektor.dynomark: turn on **iCloud** (CloudKit/Documents) with container `iCloud.com.studiovektor.dynomark`.
2. Make the App Store profile again and upload it to Codemagic under the same name (`DYNOMARK App Store`).
3. Privacy pages: location (Nearby), photos and videos on the device, optional iCloud copy.

## 1.6 (during a session)
- **Session plans**: project, try-hard, volume, easy; built from the working grade; ticks off as you log.
- **Lock Screen session** (iOS 17+; rest timer and "log again" buttons), **widget**, **Siri / Shortcuts / Action button** ("Log a climb").
- **Apple Health** (opt-in): saves finished sessions as climbing workouts, shows heart rate on the session page. Heart rate is never stored, backed up or sent.

- **Crew nearby** (1 Dec, iPhone): friends close by over Bluetooth, or other climbers too if both choose it; off by default; random 10-minute codes, no location; block and report. `src/crew/Nearby.tsx`, `radio.ts`, `ios/App/App/Nearby.swift`, migration `20261203000000_crew_nearby.sql` (NOT RUN; 24 checks pass on a throwaway Postgres). Android needs a NearbyPlugin with the same id prefix `D1A0C11B-7B3E-4D52-`. Test on two iPhones.
- **Train:** starting a routine (or adding an exercise) gives empty sets; last time stays in the Previous column, and ticking an empty set repeats it.

### Needs before a 1.6 build
1. App Group `group.com.studiovektor.dynomark`; App ID: turn on **App Groups** and **HealthKit**.
2. New App ID com.studiovektor.dynomark.widgets with that App Group, and an App Store profile named `dynomark_widgets_app_store` in Codemagic.
3. Both App Store profiles made again.
4. Privacy policy: Apple Health section (Apple requires it). App Privacy answers stay the user's call.

## 1.7 (reasons to come back)
- **Goals** (grade, project, number of sends, sessions a week), **training load** (this week against the usual; neutral wording), **gym resets** (note a reset, shelve projects).
- **Crew: Climbing soon** (gym + time, "I'm in", hidden 6 hours after) and **Climb it together** (Eiffel Tower, Burj Khalifa, El Capitan, Everest; team total and own part only, no ranking).

### Needs before 1.7
1. Run `supabase/migrations/20261202000000_crew_plans_challenges.sql` (user's OK), then test with two accounts. Until then both sections stay hidden.
2. Privacy pages and App Privacy: plans share a gym and a time with friends; challenges share a total.
3. No push notifications: friends see a plan when they open Crew.

## Android
Backup, media, import, plans, goals, load, resets and the Crew features are shared code (media and backup need a test on a phone). iCloud, Lock Screen, widget, Siri and Health are iPhone only.

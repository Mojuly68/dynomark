# 1.6 (iPhone + Apple Watch)

Branch `v1.6-release` (worktree `send-app-151`), from `v1.5.1`. Takes the place of 1.5.1, which was never submitted.

In: Train starts with a clear list, session plans, goals, training load, gym resets, Crew nearby, corrected country names.
Not in (needs Apple setup): Lock Screen session, widget, Siri, Apple Health. Their web code is in the build but hides itself.
Not in (needs a database change): Climbing soon, Climb it together. Hidden until `20261202000000_crew_plans_challenges.sql` runs.

Before submitting:
1. User's OK, then run `supabase/migrations/20261203000000_crew_nearby.sql`. Until then Nearby is hidden.
2. Two iPhones: Nearby with friends only, then other climbers; block; Bluetooth off; permission refused.
3. Privacy page live (Crew nearby section), on studio-vektor.com `/dynomark/` and `/send/`.
4. @dynomark_crew auto-accept on for the review.

## What's New

Know where you're going, and who's at the gym.

• Crew nearby: see which friends are at the gym with you, or meet other climbers if you both choose to. Off until you turn it on. Uses Bluetooth, never your location.
• Session plans: project, try-hard, volume or easy day, built from your own sends. It ticks off as you log.
• Goals: a grade, a project, a number of sends, or sessions a week. Progress fills in from your log.
• Training load: how this week compares with your usual.
• Gym resets: note when a wall was stripped and shelve the projects that went with it.
• Train: a routine starts with a clear list. Last time stays beside it.
• Fixed two country names in the gym list.

## Review notes (replace the 1.5.1 paragraph)

NEW IN 1.6
- Crew nearby (Crew, "Crew nearby", Turn on): off by default, asks for Bluetooth only when turned on, and runs only while the app is open. The phone sends out a random code that changes every few minutes: no name, account or location. People choose "My crew only" or "My crew and other climbers"; two people who aren't friends see each other only if both chose the second. Block and report are in the list. It needs two iPhones with the app open.
- Session plans: Log a climb, "Plan this session".
- Goals and training load: Progress. Training load is a count from the log, with no medical claims.
- Gym resets: a gym's page, "A wall was reset".

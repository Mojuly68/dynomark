# Apple Watch copy for 1.3 (29 Nov 2026)

Drop-in text that adds the Apple Watch app to every 1.3 asset. Facts checked against the watch app on `main`
(three-tap logging with the Digital Crown, Undo, session page with End session, max hangs 3 × 7 s with 2-min rests and
crown-set added weight, haptics for the last 3 s of a hang and at each switch with the wrist down, sync to the iPhone
log, climbs wait on the phone until a gym is chosen, watchOS 10+, free, no Apple Health).
Competitor facts: App Store listings read 29 Nov 2026 (Hevy has an Apple Watch app with heart rate; KAYA and
Lattice Training are "Only for iPhone").

Until 1.3 is live: website and posts say "Coming in 1.3". Switch to "New" the day it's released.

---

## App Store: What's New in 1.3 (add as the first bullet)

```
• NEW: DYNOMARK for Apple Watch. Log a climb in three taps with the Digital Crown, see your session and run max hangs with taps on your wrist. Climbs sync to your iPhone log.
```

## App Store: description (new section, after LOG IN SECONDS)

```
ON YOUR WRIST (Apple Watch)
• Log a climb in three taps: Log, turn the Digital Crown to the grade, tap the outcome
• See your session: time, sends and top grade
• Max hangs timer with a tap on your wrist for the last 3 seconds, even with your wrist down
• Climbs sync to your iPhone log. Free, watchOS 10 or later
```

Opening line, if there's room: `…chase your projects, and log from your Apple Watch.`

## Keywords (100 chars; swap in "watch")

Current 1.3 keywords plus `watch` if it fits; drop the weakest term to make room. Check with `store/check_lengths.py`.

## Promotional text (after 15 Dec, ≤170)

`Log every send in seconds, now from your Apple Watch too. Warm up from your own grades, chase projects and climb with your crew. Private by design.` (148)

## Apple Watch screenshots (App Store Connect → 1.3 → Apple Watch)

Apple requires at least one. Take them on the real watch running TestFlight 1.3 (press the side button and the
Digital Crown together; they land in Photos on the iPhone) or from the watchOS simulator. Suggested set, sample data:
1. Session home with "Log climb"
2. Grade picker on the crown (V5)
3. Logged ✓ "V5 · Flash"
4. Max hangs ring counting down

## App Review notes (add to the 1.3 review notes)

```
APPLE WATCH: The watch app installs with the iPhone app (watchOS 10+). On the watch: tap "Log climb", turn the Digital Crown to a grade, tap it, then tap an outcome. The climb appears in today's session in the iPhone app. If no gym is chosen on the iPhone yet, watch climbs wait until one is (choose any gym on the Log screen).
The "Hang" page runs a max hangs (finger strength) timer. It uses a physical therapy extended runtime session so the countdown haptics keep working while the wrist is lowered during a hang; the session ends when the timer finishes or is stopped. The watch app does not use HealthKit and collects no data; climbs go only to the paired iPhone.
```

## Founder email (store/founder-email.md): add under "Also new"

```
**And on your wrist:** DYNOMARK now runs on Apple Watch. Log a climb in three taps with the crown between attempts, and run your hangboard max hangs with a tap on your wrist when it's time to let go. It syncs to your iPhone log and it's free.
```

## Comparison doc (store/whats-new-and-comparison.md): new table row

```
| Apple Watch app | Yes (1.3): log in 3 taps, session, max hangs timer with haptics | Yes: log workouts from the watch, heart rate | No (iPhone only) | No (iPhone only) |
```
And under "Where they're ahead", Hevy: add "heart rate in its Apple Watch app".

## Social (images in dynomark-site/social/out/, slides `watch-1`, `watch-2`; post the day 1.3 is live)

**Caption**
New: DYNOMARK on your Apple Watch ⌚ Log a send in three taps with the crown, phone stays in your bag. Plus a max hangs timer that taps your wrist when it's time to let go. Free on iPhone + Apple Watch → link in bio.
#climbing #bouldering #applewatch #climbingtraining #hangboard #indoorclimbing

**TikTok** (story images as a photo carousel)
Logging climbs from my watch now ⌚ three taps, back on the wall #climbing #bouldering #applewatch #climbingtok

## Website (done in dynomark-site, not live yet)

Home: "Coming in 1.3" Apple Watch section (#watch) + nav link, hero line "Apple Watch app in 1.3", Pro free list,
FAQ "Is there an Apple Watch app?", comparison row (Hevy ahead on heart rate; KAYA/Lattice iPhone only).
Support: "Apple Watch (from 1.3)" question. Privacy: watch sync bullet. Release day: badges → "New".

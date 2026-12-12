# 1.6.3: Find partners (iPhone + Apple Watch)

Branch `crew-partners` (worktree `send-app-partners`). Built with `VITE_PARTNERS=true`. TestFlight 1.6.3 (30) on 7 Dec 2026, (31) on 8 Dec 2026 (bold Crew tiles, Home button).
Paste-ready text for App Store Connect. Lengths checked with `python store/check_release_163.py`. Nothing here has been entered or submitted.

Apple's rules that matter here:
- **Name, subtitle, keywords, description, What's New and screenshots** only change with a new version, and Apple reviews them with the build. Enter them on the 1.6.3 version page, not before.
- **Promotional text** can change any time without review, but must describe the live app: switch it only after 1.6.3 is live.
- **Paid features must say so** in the metadata (guideline 2.3.2): Find partners is Pro, so the description marks it "(Pro)".

## Before submitting (each with your OK)

1. Two-account test on TestFlight: both 18+, both Pro (TestFlight purchases are free), list both, search, connect, invite, reply, block, report.
2. Privacy policy live with the "Find partners" section (draft in `public/privacy.html` on this branch, not live), on studio-vektor.com `/dynomark/` and `/send/`.
3. App Privacy and age rating updated (your declarations, answers below).
4. A listed review profile near Cupertino (see Review notes), and @dynomark_crew auto-accept on for the review, off after approval.
5. Website (dynomark-app.com) still says "no public profiles" / "no strangers": its own chat updates it after release.
6. Screenshots: add one of Find partners (sample climbers) to the 6.9" set.

---

## App name and subtitle (the tagline)

**App name** (30), unchanged: `DYNOMARK: Climbing Log`

**Subtitle** (30), CHOSEN by you on 8 Dec 2026: `Find climbing partners & log` (28/30)
Alternatives:
- `Find partners. Log every send.`
- `Climbing partners & logbook`

If you'd rather put partners in the name itself: `DYNOMARK: Climb Log & Partners` (30). This changes the name on the Home Screen search results only, not under the icon (that stays "DYNOMARK").

**Keywords** (100). "partners" and "climbing" are already in the name and subtitle, so they're left out here:
`bouldering,boulder,logbook,tracker,grades,belay,buddy,crew,gym,hangboard,training,routes,sends,meet`

---

## What's New

```
Find climbing partners near you.

• Find partners (Pro): build a climber profile, then find climbers 18 and older near your gym, matched on grades, gyms, schedule and how you like to climb. Every match shows its reasons.
• No chat with strangers: you connect with a short intro line, and invites to climb use fixed replies.
• You choose what each part of your profile shows, and can turn your listing off any time. Block and report are on every profile.
• Sessions: your requests and invites in one place, with a calendar file for each climb.
• Crew, Find partners and Sessions are now one tap apart, and Home opens Find partners.
```

## Promotional text (170, after 1.6.3 is live and after Tue 15 Dec)

`Find climbing partners near your gym, matched on grades and schedule. Log every send in seconds, warm up smart and watch your grades climb, privately.`

(Until 15 Dec keep the founding-members text.)

---

## Description

Changes from the live text: new FIND CLIMBING PARTNERS section, Crew section no longer says "no strangers, no public profiles", Pro paragraph lists partners.

```
DYNOMARK is a fast, focused logbook for indoor climbers. Log routes and boulders in a few taps, warm up with a plan built from your own sends, chase your projects, find climbing partners near you, and log from your Apple Watch.

FIND CLIMBING PARTNERS (Pro)
• A short climber profile: grades, belay skills, gyms, days and times, and how you climb
• Find climbers 18+ near your gym, ranked by match with reasons. Filter by grade, distance, gym, days and times
• No chat with strangers: connect with a short intro line, invite to climb with a gym and time, reply with fixed answers
• You choose what each part of your profile shows. Off until you list yourself. Block and report on every profile

LOG IN SECONDS
• Start a session with one tap, then log routes and boulders as you climb
• Your grades: YDS, French, UIAA, Scandinavian or Australian for routes, V-scale or Font for boulders
• Flash, onsight, redpoint, project or repeat, with attempts, wall angle, hold colour and style
• Repeat-last and duplicate for laps, and edit any session afterwards
• Mark warm-ups so easy laps don't skew your stats

ON YOUR WRIST (Apple Watch)
• Log a climb in three taps: Log, turn the Digital Crown to the grade, tap the outcome
• See your session: time, sends and top grade
• Max hangs timer with a tap on your wrist for the last 3 seconds
• Climbs sync to your iPhone log. Free, watchOS 10 or later

WARM UP SMARTER
• A warm-up ladder built from your recent working grade

CHASE PROJECTS
• Track your high point session by session
• An outlook from your own progress, labelled as an estimate
• Film attempts and compare two side by side
• A proper celebration when you send

CLIMB WITH YOUR CREW (optional)
• See your friends' sessions: sends, top grade, time on the wall, project sends and records
• Cheer with one tap. No comments
• Compare yourself with a friend, fairly: first-try rate and attempts per send
• Add friends by link, QR code or username; your contacts are never uploaded
• You choose exactly what each post shares, and an optional photo only friends see

YOUR GYMS
• 3,300+ gyms in 94 countries and territories: search, nearby, browse or map. Works offline
• Star your gyms, set a default, add a missing one, or add an outdoor crag
• Your stats at every gym, and gym-vs-gym comparison with soft or hard grade adjustments

SEE YOUR PROGRESS
• Grade progression with trend lines, volume and send rates
• Flash, onsight and redpoint rates, and attempts per send
• Streaks, personal records and milestones
• Monthly reports and your Year in climbing

TRAIN WITH PURPOSE
• 16 exercises with moving drawings and simple steps, plus your own
• Fingerboard, pull and core routines with a rest timer and your previous numbers
• Hangboard load calculator: added weight to % of body weight, and back

PRIVATE BY DESIGN
• No ads, no tracking. No account needed; Crew sign-in is optional
• Your climbing log stays on your phone. Back it up to a file or your own iCloud Drive, restore it, and export CSV any time
• Import climbs from another app or a CSV
• Share cards for sessions, records and monthly recaps

New installs start with an empty log. Want to look around first? Profile → Load the demo account.

DYNOMARK PRO
Find climbing partners, long-range progress (3 months to all time), monthly reports and Year in climbing, gym comparisons, hangboard history, every share-card style and year-long friend comparisons. Logging, warm-ups, projects, training, gyms, backup, Crew, answering partner requests and invites, and CSV export stay free.
Optional auto-renewing subscription (yearly with a 1-month free trial, or monthly) or a one-time lifetime purchase. Payment is charged to your Apple ID. Subscriptions renew automatically unless cancelled at least 24 hours before the end of the period; manage or cancel in your App Store account settings.

Terms of Use: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Privacy Policy: https://studio-vektor.com/dynomark/privacy.html
```

---

## App Review notes (add this block above the existing notes)

```
NEW IN 1.6.3: FIND PARTNERS (Crew → Find partners, or the green "Find partners" button on Home)
- Pro feature. Sign in to Crew with Sign in with Apple, then buy Pro in the sandbox (Find partners → "See Pro plans"); sandbox purchases are free.
- Only for people 18 and older: listing needs an 18+ confirmation. Optional gender and age range, plus partner preferences, are used to match both ways and are never shown to other climbers.
- No free-text messaging between climbers. A connect request carries one of a fixed set of intro lines; an invite to climb (gym, time, discipline) is answered with fixed replies. Free text exists only in a profile's short bio (280 characters) and goal line (160); links and email addresses are refused.
- Safety: off until a climber fills in a profile (finishing it lists them, and the screen says so before saving); it can be paused any time; each section has its own "who sees this"; location is only a city and a position rounded to about 10 km, never an address. Block and Report (with reasons) are on every climber's profile; blocking ends requests and invites both ways; we read reports.
- To see a result: our review profile "dynomark_crew" is listed at Berkeley Ironworks in Berkeley, California. In your climber profile pick a Bay Area gym (for example in Berkeley, Oakland or San Francisco) and finish it (that lists you); then in Find partners set Filters → Distance to the largest option.
```

(@dynomark_crew is listed at Berkeley Ironworks with auto-accept on since 8 Dec 2026; turn auto-accept off after approval.)

---

## App Privacy (App Store Connect → App Privacy → Edit). Your declaration.

Already declared: Contact Info (Name), User Content (Other User Content, Photos or Videos), Identifiers (User ID), Purchases (Purchase History).

Add, all **linked to the user**, **not used for tracking**, purpose **App Functionality**:
- **Other Data → Other Data Types**: optional gender and age range on a partner profile, used only to match climbers.
- **Location → Coarse Location**: the city and a position rounded to about 10 km on a listed partner profile, used to find climbers nearby.
- **Health & Fitness → Fitness**: the climbing stats a climber chooses to show on their profile (hardest grades, sessions a week, flash rate, projects). Recommended because they come from the exercise log.
- **Usage Data → Product Interaction**: "active recently" (the day a climber last opened Find partners), shown as days only.

Covered by what's declared already: bio, pronouns, profile answers, connect requests and invites (User Content → Other User Content); account (User ID).

## Age rating (App Information → Age Rating → Edit). Your declaration.

- **User-Generated Content: Yes** (already). Profiles are now visible to listed adult climbers who aren't friends.
- **Messaging and Chat**: there is no free-text chat; requests and invites use fixed lines. Answering **No** is accurate for "chat"; if Apple's form asks about *contact between users*, answer **Yes** (strangers can send fixed requests and invites).
- **Age assurance / restricted to adults (if asked)**: Find partners is limited to people who confirm they are 18+ (self-declared). The rest of the app stays as rated (currently 9+). Expect Apple may raise it to 13+.
- Everything else unchanged.

## Subscription text (App Store Connect → Subscriptions)

If the Pro subscription group's display description lists features, add "find climbing partners". Its reviewer screenshot can stay.

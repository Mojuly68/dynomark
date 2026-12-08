# Crew: Find climbing partners (phase 1, 7 Dec 2026)

Branch `crew-partners` (worktree `send-app-partners`), from main 53ced4f (1.6.2).

## What DYNOMARK already has, and what the feature reuses

| Brief asks for | Already in the app | Plan |
|---|---|---|
| Connections: request, accept, decline, cancel, remove, no duplicates | `friendships` (pending/accepted, one row per pair, unique index), `accept_friend()`, Crew Add/Friend screens | Reuse. A "connection" is a Crew friend. Add an optional intro to a request. |
| Block, report with reasons | `blocks` + `on_block` trigger (ends the friendship), `is_blocked_between()`, `reports` with alert emails, BlockReasons.tsx | Reuse everywhere: Find, profile, invites, messages. Add categories: harassment, inappropriate, fake profile, unsafe climbing, spam, other. |
| Profile photo | `crew_photos` (friends-only today) | Partner profiles get their own visibility setting for the photo. |
| Opt-in discovery | `discoverable` + `suggest_friends()` (migration written, **not run**) | Replaced by the partner profile's own "Show me in Find partners" switch, off by default. |
| Climbing sessions | `crew_plans` / `crew_plan_joins` = "Climbing soon" (migration written, **not run**; app hides it) | Extend into invitations: invitee, duration, discipline, status (pending, accepted, declined, cancelled, completed). |
| Nearby | Bluetooth, random codes, both sides opt in | Unchanged; "Looking for a partner now" can show there too. |
| Stats from the log | `PostData` already builds grade pyramids and records from the local log | Same functions fill "From my DYNOMARK log" stats. Only published per stat with the climber's switch, labelled "from logged climbs". |
| Grades | Stored as standard indexes, shown in each climber's own system | Profile stores indexes. Viewers see YDS/V or their own system. Routes and boulders stay separate. |
| Gyms | Worldwide directory ids, custom gyms, outdoor crags (1.6.2) | Primary, secondary and "willing to visit" gyms are directory ids. Custom gyms/crags stay private, so they're shown by city only. |

The app is a React/Vite/Capacitor web app. The climbing log is local (AppData in storage). Crew goes through one interface, `CrewApi`, with a live Supabase implementation and a demo implementation. Everything new is added to that interface. The demo implementation gets sample climbers, which are visibly labelled "Sample" and only exist in demo mode. Nothing in the climbing log, analytics or existing navigation changes.

## Screens

Crew gets a segmented control at the top: **Crew · Find · Sessions**, with **Messages** and **My climber profile** as header buttons (five tabs don't fit one-handed at 375 px). The existing feed, friends and Nearby stay under Crew.

- **My climber profile:** 8 short steps with a progress bar, saved after every step, so it can be finished later. Steps: basics, experience and grades, disciplines, belay and safety, gyms, availability, goals, how you like to climb. "Use my DYNOMARK log" fills grades with one tap. Each section has a "Who sees this" control. Quick "Availability" sheet without opening the whole profile.
- **Find:** cards (photo, name, approximate distance, primary gym, route and boulder grades, years, disciplines, availability, belay, match % with reasons), filters in a sheet, sort, saved filters, 20 at a time.
- **Profile detail:** the sections the climber made visible, the match breakdown, then Connect / Invite to climb / Save / Report / Block.
- **Sessions:** upcoming, invitations (sent and received), past. An accepted session can be added to the calendar as an .ics file (no calendar permission needed).

## Matching engine

`src/lib/partnerMatch.ts`, pure functions, weights in one object:
grades 25, gym/location 25, availability 20, style 15, experience 10, goals 5.
- Route and boulder scored separately, weighted by what each climber wants to do together.
- Hard requirements (lead belay, top-rope belay, certified belayer) remove people from results; they are never points.
- Each score comes with its reasons ("Same gym", "Both free weekday evenings"…) and a "Based on limited information" flag when either profile is thin.
- Climbers can raise or lower what matters most (the weights).
- Unit tests in `tools/` (Node, like the other test scripts).

## Backend (Supabase project dynomark-crew)

New migration, run only with your OK:
- `partner_profiles` (one row per climber; sections as JSON; per-section visibility; `listed` switch; coarse location only: the city, plus a position rounded to about 10 km, never an address).
- `find_partners(filters, page)`: security-definer function. Returns listed climbers only, never across a block, never yourself, distance rounded, 20 per page.
- Session invitations: extend `crew_plans` (see above).
- Messages, if you choose them: `conversations` and `messages`, friends only, never across a block, RLS for both members only, report per message, delete with the account.
- `delete_my_account()` also deletes all of the above.

Push notifications need an APNs key added to Supabase plus an edge function. That's set up separately; until then, unread counts show inside the app.

## Things that change outside the code (yours to approve)

- App Store copy now says "No comments, no strangers, no public profiles". Find partners changes that, so the description, the review notes and the website would need rewriting.
- **Apple guideline 1.2** (user-generated content) applies more strongly once strangers can find and contact each other: report and block on every surface, a way to remove abusive content quickly, and a published contact. The current report alerts cover this.
- **Age rating** answers change (contact between users). The **privacy policy** and **App Privacy labels** change: profile fields, approximate location and messages if added.
- Database changes need your OK before they run.

## Your decisions (7 Dec 2026)

- **Messages:** no free text. Structured climb invites with fixed replies (I'm in / Can't make it / Running late / Another day), and a short fixed set of intro lines for connection requests. "Messages" is the invite inbox.
- **Who is listed:** opt-in, off by default, 18+ only (self-confirmed). Under-18s keep Crew with friends only.
- **Personal fields:** optional pronouns only. Age is only the 18+ check and is never shown. No gender field, no filtering or sorting on age or gender.

## Build order

2 profile → 3 Find + filters → 4 matching → 5 connections in My Crew → 6 sessions (+ messages if chosen) → 7 log stats → 8 privacy, tests, 375 px checks.
Everything stays behind `PARTNERS_ON` (demo builds, or live builds with `VITE_PARTNERS=true`) until the migration has run and the policy and store text are updated, so it can be merged without showing up early.

## Status (7 Dec 2026, branch crew-partners)

Built and working in the web demo (sample climbers, labelled "Sample climber"; nothing is sent anywhere):

- **Code:** `src/partners/` (model, match, stats, api, demo, live, ui) and four screens: `PartnerFind` (`/crew/find`), `PartnerMe` (`/crew/me`, 8 steps + overview), `PartnerDetail` (`/crew/p/:id`), `PartnerSessions` (`/crew/sessions`). Crew gets a Crew · Find partners · Sessions tab row.
- **Checked at 375 px:** profile steps save one by one; the bio refuses handles and links; listing needs the 18+ box, a city, a discipline, a grade and a gym; Find ranks with reasons; filters (including belay requirements) narrow it; connect with an intro line; accept a request; accept an invite; send an invite; unread badge clears. No overflow; no console errors apart from the preview's font 403 (node_modules junction).
- **Tests:** `node tools/test_partners.mjs`, 18 passing (weights, grades, range bonus, distance, shared gyms, schedule, priorities, beta clash, belay requirements both ways, filters, sorting).
- **Migration RUN on dynomark-crew on 7 Dec 2026 (owner's OK):** `supabase/migrations/20261208000000_crew_partners.sql` (partner_profiles, partner_visible, find_partners, partner_view, partner_request with a 20-a-day limit, partner_requests, partner_invites + my_invites / invite_create / invite_answer / invite_reply, block clean-up, grants).
- **Pro only (owner, 7 Dec 2026: "make this section a subscription option, not free"):** listing, searching, connecting and sending invites need Pro. Without Pro the climber profile stays saved but unlisted (a listed profile is unlisted when Pro lapses), Find shows a Pro gate, and answering requests and invites received stays free. The Pro page lists the perk. Enforced in the app only; the server does not check Pro (a later migration could).
- **Store and TestFlight builds:** nothing shows until a build sets `VITE_PARTNERS=true`. The 1.6.2 app in the store is unaffected (it never calls the new functions; the only change it can see is a new nullable `friendships.intro` column).

Still to do, each with your OK:

1. ~~Run the migration~~ (done 7 Dec 2026). Test with two real accounts on a `VITE_PARTNERS=true` build.
2. Privacy policy and App Privacy labels: partner profiles, rounded location, reports.
3. Age rating questionnaire (user-to-user contact) and App Review notes (demo account, how reporting and blocking work).
4. Store description and website: replace "no public profiles" wording.
5. ~~Build with `VITE_PARTNERS=true` and TestFlight~~ (1.6.3 started on Codemagic 7 Dec 2026, commit 27189f3). Submit only with your OK.

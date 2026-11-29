# DYNOMARK 1.3: release checklist and App Store text (29 Nov 2026)

1.2 went live 29 Nov. 1.3 = Crew (optional, friends only, reactions, no comments) + 168 gyms by state + Projects tab back.
Code: `main` (crew-1.3 merged 29 Nov). Build from `main`, MARKETING_VERSION 1.3. Founder cutoff end of Tue 15 Dec (Pacific).
Goal: live before 15 Dec so the founder email (store/founder-email.md) can go out with it.

## Apple Watch (added 29 Nov)

The watch app ships inside 1.3. Store text for it (What's New bullet, description section, review notes, founder email,
comparison row) is in `store/apple-watch-copy.md`; add it to App Store Connect at submission. Watch screenshots (44 mm,
from the user's watch): `store/screenshots/watch-44mm/`. Submit only after the watch sync is confirmed on the user's devices.

## Steps

1. DONE 29 Nov: Codemagic `ios-testflight` from `main` → 1.3 (14), attached to version 1.3 in App Store Connect (text saved, automatic release). Builds 11–13 predate the 15 Dec cutoff: don't submit those.
2. DONE 29 Nov: ran `supabase/migrations/20261129000000_crew_auto_accept.sql` (studio account accepts requests automatically).
3. Two-person test in TestFlight (you + one friend), plus the studio account:
   - Studio account: DONE 29 Nov. The user's own account (@moroccan) renamed to @dynomark_crew and added to `auto_accept`
     (user's choice). Post 2–3 real sessions from it before submitting.
   - Friend: signs in, adds you by link, QR or username; you accept; both post a session; react; open You vs friend;
     block and unblock; report a post (check it lands in Supabase → `reports`); delete one test account in Crew settings.
4. Upload to studio-vektor.com/dynomark/: `privacy.html`, `support.html` (Crew sections) and `c/index.html` (invite page).
   Check dynomark-app.com/c/ is live too (invite links point there).
5. App Store Connect → new version 1.3: text below, screenshots 07-crew and 08-gyms (store/screenshots/ios-6.9, ios-ipad-13),
   build 1.3, review notes, automatic release.
6. App Privacy and age rating (your declarations, answers below), then Submit for Review (your OK).

## App Privacy (App Store Connect → App Privacy → Edit). Your declaration.

Data collected, all **linked to the user**, **not used for tracking**, purpose **App Functionality**:
- **Identifiers → User ID**: the Crew account (Sign in with Apple, via Supabase).
- **Contact Info → Name**: optional first name in Crew. (Apple's email relay is not stored by the app.)
- **User Content → Other User Content**: session summaries a climber chooses to post, reactions, reports.
- **Purchases → Purchase History**: already declared for Pro (RevenueCat).
Everything else stays "not collected": the climbing log itself never leaves the phone.

## Age rating (App Information → Age Rating → Edit). Your declaration.

- User-generated content: **Yes** (usernames and posted session summaries, shown only to accepted friends).
  The app has block, report, hide and account deletion; there are no comments, messages or public profiles.
- Everything else unchanged. Expected result stays low (9+/12+ depending on Apple's form).

## What's New in This Version

```
Climb with your crew, and find your gym faster.

• Crew (optional): see friends' sessions, sends and project sends, and cheer with one tap: Allez, Send it, Crusher, Clean, Respect. No comments, no strangers, no public profiles. You choose what each post shares; your full log stays on your phone.
• You vs a friend: compare sessions, sends, top grade and first-try rate.
• 168 gyms in 23 states. Pick your state once and only your gyms show, with your favorites first.
• Projects is back in the tab bar; Crew opens from Home.
• Cleaner Home screen and layout fixes.
```

## Promotional text (until Tue 15 Dec; 158 chars)

`Founding members: download by Tue 15 Dec and get DYNOMARK Pro free, for life. Log every send in seconds, warm up smart and watch your grades climb, privately.`

## Subtitle (30) and keywords (100)

Subtitle: kept as `Log sends. Track every grade.` (option: `Log sends. Climb with friends.`)
Keywords: `climbing,bouldering,boulder,logbook,tracker,grades,hangboard,training,routes,sends,crew,friends,gym`

## Description

See store/appstore-listing-update.md, section 2 (full 1.3 description, with the subscription terms Apple requires). Entered in App Store Connect 29 Nov.

## App Review notes (replace the 1.2 notes)

```
No login needed for the logbook. The app opens with an empty log; Profile → "Load the demo account" fills every screen with sample data (labelled "Demo").

NEW IN 1.3: CREW (optional social feature)
- Open it from the Crew button at the top of Home. Sign in with Apple (any Apple ID), then pick a username.
- To see a working feed straight away: Crew → Add friends → search the username "dynomark_crew". This is our studio account; it accepts friend requests automatically and has posted sessions.
- Friends see only the session summaries a climber chooses to post (a preview with a switch for each detail appears before posting). There are no comments, no direct messages and no public profiles: friends can only react with five fixed reactions.
- Safety: open a friend's profile (tap their name), then the menu: Hide their posts from my feed, Remove from Crew, Block and report (with a reason), or Block without reporting. Reports go to a moderation table we review.
- Account deletion: Crew → Sharing and privacy (lock icon) → Delete Crew account. This deletes the Crew account and everything posted; the local log stays on the phone.
- Contacts are never uploaded: friends are added by invite link, QR code or username.

DYNOMARK Pro (in-app purchases approved with 1.1): Pro Yearly, Pro Monthly, Pro Lifetime. Profile → DYNOMARK Pro → "See Pro plans". Founding members (first download before the end of 15 Dec 2026, Pacific) get Pro without paying; the sandbox always shows the normal paywall.

External services: Supabase (supabase.com) stores Crew accounts and posted summaries; RevenueCat validates purchases. No ads, no analytics, no tracking.

New in 1.3: Crew, 168 climbing gyms by US state with favorites, Projects back in the tab bar, layout fixes.
```

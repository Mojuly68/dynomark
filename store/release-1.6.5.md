# 1.6.5: made to fit the iPhone Duo

iPhone only, from `main`. App SKU `dynomark-ios`, Apple ID 6838461384, bundle ID `com.studiovektor.dynomark`. Android is not part of this release.

## What changed since 1.6.4 (34)

- **iPhone Duo:** opened out, pages and pop-ups sit in two halves, with nothing under the clock and no button centred on the fold (the wide "Repeat last" row on Home does cross it). Shut, everything clears the clock at the side. Other iPhones look the same, apart from slightly larger weekday letters on Home.
- Tapping Log with no gym set opens the gym list (it used to leave a message off screen).
- If the log is ever empty but this phone has its automatic copy, Home offers to restore it.
- Fixed on every iPhone: Save and Cancel in Edit workout hidden behind the session bar, the photo viewer's Delete button that could not be read in the dark theme, and the "Weight to add" calculator running off the side.
- Same permissions, same privacy answers, same Pro features and prices.

## Status on 19 Dec 2026: 1.6.5 (35) was SUBMITTED to App Review on 20 Dec 2026 and is Waiting for Review (automatic release after approval)

Each step needs your OK.

1. [x] Push `main` (7d29f46).
2. [x] Codemagic, workflow **DYNOMARK on Apple's iPhone Duo simulator**: build 1 passed. Shut 466 x 678 with the clock margin on the right; open 951 x 669 sideways and 669 x 951 upright, filling the screen, with the Duo layout on. Home, Log, Progress, Projects, Train and a pop-up look right.
3. [x] Codemagic, workflow **DYNOMARK iOS → TestFlight**: 1.6.5 (35) built from 8d354f3, processed by Apple and in the Climbers group (19 Dec 2026).
4. [ ] TestFlight check on your iPhone: Log with no gym, Edit workout during a session, delete a photo.
5. [x] App Store Connect draft (19 Dec 2026): version 1.6.5, What's New, the 8 Duo pictures in order, build 35, contact email set to the studio address, automatic release after approval. The iPhone, iPad and Watch pictures carried over.
6. [x] Review note added above the existing notes; @dynomark_crew auto-accept turned ON 20 Dec 2026 (Supabase `auto_accept`). Turn it OFF after approval: `delete from public.auto_accept where id = (select id from public.profiles where username = 'dynomark_crew');`
7. [x] Submitted 20 Dec 2026 with your OK. Availability read 174 available, 1 not (never China mainland). Build 35 was not tested on a real phone by Claude before submitting.

The SDK decides whether the app fills the open Duo: it needs iOS 27.1 or later, and `xcode: latest` gave 27.2 on 19 Dec 2026.
The app's iPhone lock to upright still applies on the cover screen. Apple says the open screen ignores it.

## What's New (in the draft)

```
DYNOMARK now fits iPhone Duo.

• Open it up and your log, progress, projects and training sit in two clear halves.
• Log a climb on the left and watch your session build on the right.
• No gym set yet? Tapping Log now takes you straight to the gym list.
• If your log ever goes missing, Home offers to bring back this phone's automatic copy.
• Fixed: Save was hidden while editing a workout during a session, and the weight calculator ran off the screen.
```

## Review note (add on top, needs your OK)

```
NEW IN 1.6.5: layout for iPhone Duo (both displays) and small fixes. No new permissions, data collection or purchases.
```

## Pictures

Retaken 19 Dec 2026 on Apple's Duo simulator, with the real clock and lettering. Ready to upload with 1.6.5.

`store/screenshots-duo/01-home.png` to `08-gyms.png` go in the iPhone Duo slot. Nothing else changes.

# 1.6.5: made to fit the iPhone Duo

iPhone only, from `main`. App SKU `dynomark-ios`, Apple ID 6838461384, bundle ID `com.studiovektor.dynomark`. Android is not part of this release.

## What changed since 1.6.4 (34)

- **iPhone Duo:** opened out, pages and pop-ups sit in two halves with nothing to tap on the fold and nothing under the clock. Shut, everything clears the clock at the side. Other iPhones look the same, apart from slightly larger weekday letters on Home.
- Tapping Log with no gym set opens the gym list (it used to leave a message off screen).
- If the log is ever empty but this phone has its automatic copy, Home offers to restore it.
- Fixed on every iPhone: Save and Cancel in Edit workout hidden behind the session bar, the photo viewer's Delete button that could not be read in the dark theme, and the "Weight to add" calculator running off the side.
- Same permissions, same privacy answers, same Pro features and prices.

## Status on 19 Dec 2026: pushed and checked on Apple's Duo simulator; no TestFlight build, nothing submitted

Each step needs your OK.

1. [x] Push `main` (7d29f46).
2. [x] Codemagic, workflow **DYNOMARK on Apple's iPhone Duo simulator**: build 1 passed. Shut 466 x 678 with the clock margin on the right; open 951 x 669 sideways and 669 x 951 upright, filling the screen, with the Duo layout on. Home, Log, Progress, Projects, Train and a pop-up look right.
3. [ ] Codemagic, workflow **DYNOMARK iOS → TestFlight**: builds 1.6.5 and uploads it. The build number is set automatically.
4. [ ] TestFlight check on your iPhone: Log with no gym, Edit workout during a session, delete a photo.
5. [ ] App Store Connect: create version 1.6.5, paste What's New, add the 8 Duo pictures (see `duo-screenshots.md`), attach the build. The iPhone and iPad pictures carry over.
6. [ ] Add the review note below above the existing notes. Turn @dynomark_crew auto-accept on for the review and off after approval.
7. [ ] Check availability still reads 174 of 175 (never China mainland), then submit.

The SDK decides whether the app fills the open Duo: it needs iOS 27.1 or later, and `xcode: latest` gave 27.2 on 19 Dec 2026.
The app's iPhone lock to upright still applies on the cover screen. Apple says the open screen ignores it.

## What's New (needs your OK)

```
DYNOMARK now fits iPhone Duo.

• Open it up and your log, progress, projects and training sit in two clear halves, with no buttons on the fold.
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

**Retake before uploading.** The clock in the current set is drawn with separate Wi-Fi and battery signs; the real Duo shows them as one ring. The app also uses Apple's font on iPhone, and the set was taken in a desktop browser with Roboto.

`store/screenshots-duo/01-home.png` to `08-gyms.png` go in the iPhone Duo slot. Nothing else changes.

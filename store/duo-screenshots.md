# iPhone Duo store pictures

Made 19 Dec 2026. Nothing has been uploaded. Remake with: start `send-app-capture` (port 5185), then `node store/make-duo-screenshots.mjs`.

- **Upload these 8, in order:** `store/screenshots-duo/01-home.png` to `08-gyms.png` (2853 x 2007, PNG, no transparency).
- `store/screenshots-duo/plain/` has the same 8 screens with no headline or phone frame, as spares.
- **App SKU:** `dynomark-ios` (Apple ID 6838461384).

## Before uploading

0. **Retake this set on Apple's Duo simulator.** Its drawn clock does not match the real one, and its lettering is Roboto, not the Apple font the iPhone app uses.
1. **Ship 1.6.5 first** (steps in `release-1.6.5.md`). The live 1.6.4 does not have the Duo layout, so these pictures would show something customers cannot get. New pictures need a new version anyway.
2. Check the new build on TestFlight, on a real Duo if at all possible. The layout has only been checked in a desktop browser at the Duo's sizes.
3. Adding pictures to the Duo slot makes the App Store mark the app as made for iPhone Duo.

## Where

App Store Connect > DYNOMARK > the new version > Previews and Screenshots > iPhone Duo. Drop in the 8 files and check the order. Leave the regular iPhone and Apple Watch sets alone.
Availability stays as it is (174 of 175: never China mainland).

## What is in the pictures

Real app screens with the built-in demo climber and Pro on. The clock, Wi-Fi and battery, the phone outline and the faint fold line are drawn by the script.
No Apple artwork, and nothing from `duo-simulator/` (its 3D phone is private).

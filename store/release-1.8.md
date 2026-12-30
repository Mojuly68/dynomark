# 1.8.0: Lock Screen, week widget, Siri

iPhone and iPad. Branch `v1.8` (worktree `send-app-18`), cut from `main` at d3ab6da (1.7.0). Android is not part of this release.
App SKU `dynomark-ios`, Apple ID 6838461384, bundle ID `com.studiovektor.dynomark`.

## What the update adds

- **Lock Screen session and Dynamic Island** (Live Activity, iOS 17+): gym, time, climbs, sends and top grade while a session runs. Buttons log the last climb again and start a 3:00 rest. The rest countdown from Train shows there too.
- **Week widget** (iOS 17+): climbs, sessions and streak this week, top grades this month, one tap to Log. Home Screen (small, medium) and Lock Screen.
- **Log a climb** with Siri, Shortcuts or the Action button (Siri phrases iOS 17+). It records a Flash, the same default as the Log screen, unless the result is changed.
- Left out: Apple Health (`HealthPlugin.swift` on `v1.6`), until the privacy wording exists.

## Against the unshipped `v1.6` code

Ported onto `main`, then changed before the first compile:

- Siri, Shortcuts and Action button code is in the app only (it was also in the widget), and the shortcut is marked iOS 17 (the initializer it uses is).
- Lock Screen session offered from iOS 17 only, since the widget that draws it needs 17.
- A Siri or Lock Screen log counts on the widget at once. The widget drops last month's top grades and a lost streak by itself.
- Lock Screen card made shorter (iOS cuts it off above 160 points). The widget's Log button stays readable on tinted Home Screens.
- The watch inbox and the iPhone inbox can no longer overwrite each other's climbs (`lib/watch.ts`, `saveInbox`), and an old count is not sent back to the Lock Screen.

## Checked on this PC

- Type check, store build, and `tools/test_backup.mjs`, `test_goals.mjs`, `test_partners.mjs`, `test_live.mjs` (new): all pass.
- The built web app, told it is an iPhone with stand-in plugins: watch and Siri climbs both saved, two quick Lock Screen taps both saved, rest countdown sent to the plugin.
- Swift: syntax only. **Not compiled**, no iOS SDK here. The first Codemagic build is the first compile.

## Status. Each step needs your OK

1. [ ] Apple developer site (below).
2. [ ] Codemagic: both profiles (below).
3. [ ] Push `v1.8`.
4. [ ] Codemagic, workflow **DYNOMARK iOS → TestFlight**, branch `v1.8`.
5. [ ] TestFlight check on your iPhone (below).
6. [ ] App Store Connect version 1.8.0 (texts below). Submit.

## Apple setup

1. Identifiers → App Groups → `group.com.studiovektor.dynomark`.
2. App ID `com.studiovektor.dynomark`: turn on **App Groups**, pick that group.
3. New App ID `com.studiovektor.dynomark.widgets` (name "DYNOMARK Widgets"), **App Groups** with the same group.
4. Profiles: make the DYNOMARK App Store profile again, and a new App Store profile for the widget App ID, both with the same distribution certificate as now.
5. Codemagic → Code signing identities: the app profile under the reference name `dynomark_app_store`, the widget one as `dynomark_widgets_app_store`. The watch profile stays.

## On the phone

- Log a climb in a session: the card appears on the Lock Screen (iOS asks once to allow it).
- On the card: "log again", then "Rest 3:00" and "Stop rest". Open the app: the climbs are in the session.
- Finish the session: the card goes.
- Add the widget (small, medium, Lock Screen), then check it in a tinted or clear Home Screen.
- "Hey Siri, log a climb in DYNOMARK", with the app closed. Set the Action button to the Log a climb shortcut.
- With an Apple Watch: log one on the watch and one by Siri with the app closed, then open it. Both are there.

## Store version (when prepared)

Title, subtitle and keywords are the drafts in https://claude.ai/artifact/TxZQ7HqjZVXoXpcKtETLyi :

| Field | Text | Characters |
|---|---|---|
| Name | `DYNOMARK: Climb Log & Tracker` | 29 / 30 |
| Subtitle | `Bouldering, Grades & Partners` | 29 / 30 |
| Keywords | `watch,logbook,hangboard,training,routes,sends,gym,crew,belay,buddy,meet,onsight,redpoint,flash,crag` | 99 / 100 |

What's New:

```
Your session, without opening the app.

• Lock Screen and Dynamic Island: time, climbs, top grade and a rest timer while you climb. Log your last climb again with one tap.
• Widget: your climbing week on the Home Screen or Lock Screen.
• Log a climb with Siri, Shortcuts or the Action button.

These need iOS 17 or later.
```

Review note (on top):

```
NEW IN 1.8.0: a Live Activity for the running climbing session (Lock Screen and Dynamic Island), a week widget, and a "Log a climb" App Intent for Siri, Shortcuts and the Action button. To see the Live Activity: choose a gym, tap + (Log) and save a climb. No new data collection or purchases.
```

For the featuring nomination, "New in this update:" (only after the TestFlight check passes):

> your session on the Lock Screen and Dynamic Island with a rest timer, a widget with your week, and logging a climb by Siri, Shortcuts or the Action button.

With that filled in, the description in `resource/apps/FEATURING.md` is 801 of 1,000 characters.

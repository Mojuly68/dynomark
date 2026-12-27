# DYNOMARK on the Amazon Appstore (draft, 27 Dec 2026)

APK built (see the end of this file). Nothing has been uploaded to Amazon.

## SKUs
- App SKU: `com.studiovektor.dynomark` (set in the console 27 Dec, same as the package name)
- Lifetime (entitlement): `com.studiovektor.dynomark.pro.lifetime`, $49.99
- Subscription parent: `com.studiovektor.dynomark.pro`
  - Term SKU yearly: `com.studiovektor.dynomark.pro.yearly`, $19.99
  - Term SKU monthly: `com.studiovektor.dynomark.pro.monthly`, $2.99

## Paste-ready listing text

### Display title (22/250)
DYNOMARK: Climbing Log

### Short description (142/1200)
Log climbs in seconds, warm up from your own grades, chase projects and find climbing partners near you. No ads, and no account needed to log.

### Long description (2661/4000)
DYNOMARK is a fast, focused logbook for indoor climbers. Log routes and boulders in a few taps, warm up with a plan built from your own sends, chase your projects and find climbing partners near you.

LOG IN SECONDS
• Start a session with one tap, then log routes and boulders as you climb
• Your grades: YDS, French, UIAA, Scandinavian or Australian for routes, V-scale or Font for boulders
• Flash, onsight, redpoint, project or repeat, with attempts, wall angle, hold colour and style
• Mark warm-ups so easy laps don't skew your stats

FIND CLIMBING PARTNERS (Pro)
• Find climbers 18+ near your gym, matched on grades, schedule and how you climb
• No chat with strangers: connect with a short intro line, invite to climb, reply with fixed answers
• Off until you create a climber profile. You choose what each part shows, and can pause any time
• Block and report on every profile

WARM UP SMARTER
• A warm-up ladder built from your recent working grade

CHASE PROJECTS
• Track your high point session by session
• An outlook from your own progress, labelled as an estimate
• A proper celebration when you send

CLIMB WITH YOUR CREW (optional)
• See your friends' sessions: sends, top grade, project sends and records
• Cheer with one tap. No comments
• Add friends by link, QR code or username
• You choose what each post shares

YOUR GYMS
• 3,300+ gyms around the world: search, browse or map
• Star your gyms, add a missing one, or add an outdoor crag
• Your stats at every gym

SEE YOUR PROGRESS
• Grade progression with trend lines, volume and send rates
• Flash, onsight and redpoint rates, and attempts per send
• Streaks, personal records and milestones
• Monthly reports and your Year in climbing (Pro)

TRAIN WITH PURPOSE
• Fingerboard, pull and core routines with a rest timer and your previous numbers
• Hangboard load calculator: added weight to % of body weight, and back

PRIVATE BY DESIGN
• No ads, no tracking, and no account needed to log
• Your climbing log stays on your phone. Only what you share in Crew or Find partners, which need a Google sign-in, is stored online
• Back up to a file, or export CSV any time

DYNOMARK PRO
Find climbing partners, long-range progress (3 months to all time), monthly reports and Year in climbing, gym comparisons, hangboard history and every share-card style. Logging, warm-ups, projects, training, gyms, backup, Crew and CSV export stay free.
Pro is an optional auto-renewing subscription (yearly or monthly) or a one-time lifetime purchase, charged to your Amazon account. Subscriptions renew until you cancel in your Amazon account.

Privacy policy: https://studio-vektor.com/dynomark/privacy.html

### Product feature bullets
Log routes and boulders in a few taps, in your own grade system
See your progress: grade trends, send rates, streaks and records
3,300+ gyms worldwide, plus your own gyms and outdoor crags
Find climbing partners 18+ near your gym (Pro), with block and report
No ads and no account needed to log; your log stays on your device

### Keywords
climbing, bouldering, logbook, climb log, rock climbing, gym, training, hangboard, grades, climbing partner

### Testing instructions
No login is needed for the logbook. Open the app, skip the welcome screens, tap the + button, choose a gym, a grade and a result, then tap Log. Profile > "Load the demo account" fills every screen with sample data. Pro: Profile > DYNOMARK Pro > See Pro plans. Crew is optional and uses Google sign-in.

## Build and files (27 Dec 2026)
- Build: `bash store/build-amazon.sh` (signed with the Play upload key). Output copied to `store/amazon/DYNOMARK-amazon-1.6.6.apk` (versionCode 14).
- Images: `store/amazon/` (promo-1024x500.png, icon-512.png, icon-114.png, screenshots/ 8 x 1080x1920).
- RevenueCat: app "Dynomark (Amazon)" in project Dynomark; three products attached to `dynomark_pro`.
- Still to do: create the app and purchase items in the Amazon console; put its `AppstoreAuthenticationKey.pem` in `android/app/src/amazon/assets/` and rebuild; paste the Amazon Shared Key into RevenueCat ("Set secret"); submit. Purchases are untested (no Fire device). Never China mainland.


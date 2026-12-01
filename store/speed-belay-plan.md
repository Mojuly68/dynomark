# Speed Belay and Crush: build plan

1 Dec 2026. Design: https://claude.ai/artifact/FRXGxYyvY6GVJBhwk8owpW. Nothing built. No dating anywhere.

## What it is

- **Speed Belay:** an evening at a gym. Climbers rotate partners every 15 minutes. One shared height, no ranking.
- **Crush (working name):** you privately tap someone you met and would climb with again. They only find out if they tap you too. Then the app suggests a time. No chat.

## Facts that shape the build

1. **Phones sit in bags during a climb.** The app has no notifications today, so a phone can't be relied on for "time's up" or "stop". The gym screen, the host and staff are the real signal; phones are extra. The "Stop everyone" button must say so.
2. **Gym signal is often poor.** Timers run from an agreed start time on each device, so they keep going offline. The host's device must be able to run the whole night alone.
3. **Belaying is the gym's decision.** The app never says someone is safe to belay.
4. **Names of people who aren't friends are shown** at an event. Only to people checked in to the same night, and only until it ends.

## Stage 1: host-only pilot (no accounts, no server)

One page on a tablet, works offline. The host types first names and ticks top rope or lead. It makes the pairs, runs the timer and fills the gym screen (mirror the tablet, or a second window). Climbers need nothing.

- Reuses: the host and gym screens from the design, the games list, the run sheet.
- Pairing rules: same belay type, nobody twice, close grades, a group of three when the number is odd. Tested with every size from 4 to 40.
- Lives at dynomark-app.com (a hidden page, not in search), so it needs no App Store release.
- **Purpose:** find out at one gym whether people like it, and whether 15 minutes is enough, before building the rest.

## Stage 2: climbers' phones (app 1.8)

- **Server (Supabase, new tables, functions only, no direct access):** nights, members, rounds, pairs. Join with a 6-letter code or QR. Hosts are people we approve, so nobody can open fake events.
- **Pairing on the server.** Weight range is optional, never sent to any phone (host included), and deleted when the night ends.
- **App:** invite, check in, waiting, partner, partner check, round, swap, end. Your own climbs go to your log; you never write in someone else's.
- **Live updates:** the app asks every few seconds while open. No background work.
- **Safety:** ask for a change (host only sees it), block and report, host can remove someone.
- **Needs:** a Crew account, signal at check in, the 1.6 and 1.7 releases out first.

## Stage 3: Crush (app 1.8 or 1.9)

- Only people you met: Speed Belay partners and friends. Never strangers, never search.
- A tap is stored on the server and readable by nobody. The server only ever answers "you both tapped".
- At most 10 open taps, each gone after 60 days. Taking one back doesn't let you tap again for 7 days, so nobody can fish for answers.
- When it's mutual: each picks from times the phone suggests from their own log (worked out on the phone). The result becomes a "Climbing soon" plan (1.7).
- Blocking removes taps both ways, silently.
- **Name:** "Crush" may read as dating to Apple and could raise the age rating. "Rematch" says the same without the risk. Decide before the App Store text is written.

## Stage 4: after it works

Notifications (partner, time's up, mutual Crush), Apple Watch round timer, gym pages, a web sign-up page.

## Before the first night

- The gym agrees, its waivers and belay checks cover the event, staff on the floor.
- The gym's insurance question is the gym's to answer.
- Privacy policy section, support page and review notes (stage 2).
- Adults only for the pilot, unless the gym runs it under its own youth rules.

## Not in the plan

Dating, photos to swipe, chat, public profiles, rankings, pairing by age or gender.

## Order

1.5.1, 1.6, 1.7 ship as planned. Stage 1 can be built alongside, as it touches none of them.

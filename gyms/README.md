# Worldwide gym directory

| File | What it is |
|---|---|
| `verified.tsv` | Locations read on the operator's own website, with the page and date. Edit this. |
| `operators_us.json` | The original 168 US gyms (ids must never change: sessions point at them). |
| `reviewed.csv` | Optional. Approved user submissions and hand-added gyms, same columns as `dataset/gyms.csv`. |
| `fetch_osm.py` | Downloads OpenStreetMap's climbing facilities to `raw/` (git-ignored). |
| `build_gyms.py` | Merges everything, writes `public/gyms/` (app) and `dataset/` (open CSV and JSON). |
| `schema.sql` | Normalized database schema for future cloud sync. Not run anywhere. |

## Everyday tasks

- **Add or correct a chain location:** add a line to `verified.tsv` (only what the page states, `-` if not stated), then build.
- **Approve a submission** (email "Missing gym: ..."): check it on the gym's own website, add a row to `reviewed.csv` with `last_verified`, then build. Leave `gym_id` empty for a new id.
- **Import a CSV:** save it as `reviewed.csv` with the `dataset/gyms.csv` column names. **Export:** `dataset/gyms.csv`.
- **Refresh OpenStreetMap:** `python gyms/fetch_osm.py --fresh`, then build.

```
python gyms/build_gyms.py --check   # counts only
python gyms/build_gyms.py           # write files; add --rev 2 for a second build on the same day
```

Needs the three Natural Earth files in `raw/ne/` (public domain, github.com/nvkelso/natural-earth-vector, `geojson/`).

## Updating without an app release

Upload `public/gyms/` (version.json, index.json, c/) to `https://dynomark-app.com/gyms/` with
`Access-Control-Allow-Origin: *`. The app checks `version.json` at most once a day when a gym screen opens, downloads a newer
index once and uses it from the next launch. Nothing about the climber is sent. Keep `"format": 1`; a new format needs an app release.

## Rules

- Never invent a gym, branch, address or position. Empty is fine.
- Never reuse or change an id. When an OpenStreetMap gym becomes verified, its old id stays in `other_ids` and still resolves.
- Not used as sources: BoulderingList (terms: no scraping without permission), Bouldering Wall (no systematic reproduction for a commercial
  service), Cliff Culture (blocks automated reading), FindClimbing (no terms shown). Checked 29 Nov 2026.
- License: the dataset contains OpenStreetMap data, so `dataset/` is under **ODbL 1.0**: credit "© OpenStreetMap contributors"
  (shown in the app) and keep the list available to anyone who asks. Climbing logs are separate and not affected.
- `verified` = the gym was on its operator's website on that date. Address or position may still come from OpenStreetMap.

## Operators not confirmed (29 Nov 2026)

Earth Treks (domain no longer theirs; historical), Urban Climb (domain for sale), ClimbOz and B-Share (domains don't resolve),
DAV Kletterzentren (no readable list; their gyms come from OpenStreetMap). The Depot is now Depot Climbing. Parthian is now part of The Font.
Climbing Hangar Bristol left out (looked pre-opening). Boulder Lab Heidelberg and Sender One Thousand Oaks: not open yet.

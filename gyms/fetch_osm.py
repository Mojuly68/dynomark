"""Download every named climbing facility from OpenStreetMap (ODbL) into gyms/raw/osm.json, in small worldwide queries.

Run only when refreshing the dataset (a few MB in total):
    python gyms/fetch_osm.py            # carries on where it stopped
    python gyms/fetch_osm.py --fresh    # starts over
Outdoor crags are dropped later, in build_gyms.py.
"""
import json, pathlib, re, sys, time, urllib.parse, urllib.request

RAW = pathlib.Path(__file__).parent / 'raw'
TILES = RAW / 'tiles'
SERVERS = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter']

# Exact tag values are indexed, so each of these small worldwide queries is quick.
SPORTS = ['climbing', 'bouldering', 'climbing;bouldering', 'bouldering;climbing', 'indoor_climbing', 'climbing;fitness', 'fitness;climbing', 'climbing;yoga', 'yoga;climbing',
          'climbing;fitness;yoga', 'climbing;yoga;fitness', 'multi;climbing', 'climbing;multi', 'climbing;gymnastics', 'gymnastics;climbing', 'climbing;climbing_adventure', 'climbing_adventure;climbing',
          'badminton;climbing', 'climbing;badminton', 'climbing;squash', 'squash;climbing', 'climbing;tennis', 'tennis;climbing', 'climbing;parkour', 'parkour;climbing', 'climbing;crossfit', 'climbing;speleology']
FACILITY = ['["leisure"="sports_centre"]', '["leisure"="fitness_centre"]', '["leisure"="sports_hall"]', '["leisure"="climbing"]', '["indoor"="yes"]', '["building"]', '["amenity"="gym"]']

def jobs():
    for f in FACILITY: yield 'climbing' + re.sub(r'\W+', '_', f), '[out:json][timeout:170];nwr["sport"="climbing"]["name"]%s;out tags center;' % f
    rest = [s for s in SPORTS if s != 'climbing']
    for k in range(0, len(rest), 6):
        yield 'multi_%d' % k, '[out:json][timeout:170];(%s);out tags center;' % ''.join('nwr["sport"="%s"]["name"];' % s for s in rest[k:k + 6])

def fetch(q):
    for attempt in range(9):
        url = SERVERS[attempt % len(SERVERS)]
        try:
            req = urllib.request.Request(url, data=urllib.parse.urlencode({'data': q}).encode(), headers={'User-Agent': 'climbing-gym-directory/1.0'})
            d = json.load(urllib.request.urlopen(req, timeout=175))
            if d.get('remark') or 'elements' not in d:
                raise RuntimeError(d.get('remark', 'bad answer'))
            return d
        except Exception as e:
            print('  retry', url.split('/')[2], str(e)[:80], flush=True)
            time.sleep(5 + 5 * attempt)
    return None

def main():
    TILES.mkdir(parents=True, exist_ok=True)
    if '--fresh' in sys.argv:
        for f in TILES.glob('*.json'): f.unlink()
    todo, missing = list(jobs()), []
    for i, (name, q) in enumerate(todo):
        f = TILES / (name + '.json')
        if f.exists(): continue
        d = fetch(q)
        if d is None:
            missing.append(name); print('FAILED', name, flush=True); continue
        f.write_text(json.dumps(d, ensure_ascii=False), encoding='utf-8')
        print(i + 1, '/', len(todo), name, len(d['elements']), flush=True)
        time.sleep(2)
    seen, stamp = {}, ''
    for f in TILES.glob('*.json'):
        d = json.loads(f.read_text(encoding='utf-8'))
        stamp = max(stamp, d.get('osm3s', {}).get('timestamp_osm_base', ''))
        for e in d['elements']: seen[(e['type'], e['id'])] = e
    (RAW / 'osm.json').write_text(json.dumps({'stamp': stamp, 'elements': list(seen.values())}, ensure_ascii=False), encoding='utf-8')
    print(len(seen), 'named climbing entries; OSM data as of', stamp, '; failed:', missing)

if __name__ == '__main__':
    main()

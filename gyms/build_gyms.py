"""Build the worldwide gym directory. See gyms/README.md.

    python gyms/build_gyms.py            # writes public/gyms/ (app), gyms/dataset/ (open CSV + JSON)
    python gyms/build_gyms.py --check    # build in memory and print counts only

Sources, in order of trust:
  1. gyms/operators_us.json  the 168 US gyms the app already had (read on the operators' own sites, Nov 2026)
  2. gyms/verified.tsv       locations read on the operators' own sites
  3. gyms/reviewed.csv       gyms added by hand or approved from user submissions (optional)
  4. gyms/raw/osm.json       OpenStreetMap, ODbL (fetch_osm.py): everything else, marked unverified
Nothing is invented: a field no source states stays empty.
"""
import csv, json, math, pathlib, re, sys, unicodedata
from collections import Counter, defaultdict

HERE = pathlib.Path(__file__).parent
RAW = HERE / 'raw'
APP = HERE.parent / 'public' / 'gyms'
OUT = HERE / 'dataset'
TYPES = ['bouldering', 'top-rope', 'lead', 'auto-belay', 'rope']  # bit order in the index; never reorder
LETTER = {'b': 'bouldering', 't': 'top-rope', 'l': 'lead', 'a': 'auto-belay', 'r': 'rope'}
FACILITIES = ['moonboard', 'kilter', 'tension', 'spray', 'hangboard', 'campus', 'training', 'fitness', 'sauna']
# Countries whose Natural Earth admin-1 units are small counties or departments: use the larger region instead.
USE_REGION = {'FR', 'IT', 'ES', 'GB', 'BE', 'GR', 'SI', 'LV', 'MK', 'MT', 'PH'}

def norm(s):
    s = unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower().replace("'", '')
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()
STOP = set('climbing climb gym gyms the centre center boulder bouldering boulders halle hall boulderhalle kletterhalle kletterzentrum escalade salle bloc wall walls indoor rock de la le les du and arrampicata escalada rocodromo climbinghall klimcentrum klimhal'.split())
def toks(s): return set(norm(s).split())
def core(s): return toks(s) - STOP
def km(a, b, c, d):
    p = math.pi / 180
    h = 0.5 - math.cos((c - a) * p) / 2 + math.cos(a * p) * math.cos(c * p) * (1 - math.cos((d - b) * p)) / 2
    return 12742 * math.asin(math.sqrt(max(0, h)))
def slug(s): return re.sub(r'\s+', '-', norm(s))

# ------------------------------------------------------------------ geography
class Geo:
    def __init__(self):
        load = lambda n: json.loads((RAW / 'ne' / (n + '.geojson')).read_text(encoding='utf-8'))['features']
        self.states, self.countries, self.names = defaultdict(list), [], {}
        for f in load('ne_50m_admin_0_countries'):
            p = f['properties']; cc = p['ISO_A2_EH']
            if cc == '-99': continue
            self.names[cc] = {'United States of America': 'United States'}.get(p['NAME_EN'], p['NAME_EN'])
            self.countries += [(cc, None, b, r) for b, r in self.polys(f)]
        # Territories share a code with their country, and the last one read won: fix the two that went wrong.
        self.names.update({'AU': 'Australia', 'CN': 'China'})
        self.admin = []
        for f in load('ne_10m_admin_1_states_provinces'):
            p = f['properties']; cc = p['iso_a2']
            if not cc or cc == '-1' or cc == '-99': continue
            name = (p['region'] if cc in USE_REGION and p.get('region') else None) or p.get('name_en') or p.get('name') or ''
            code = (p.get('iso_3166_2') or '').split('-')[-1] if cc in ('US', 'CA', 'AU') else ''
            self.admin += [(cc, (code, name), b, r) for b, r in self.polys(f)]
        self.cells = defaultdict(list)
        for i, (_, _, b, _) in enumerate(self.admin):
            for x in range(int(b[0] // 2), int(b[2] // 2) + 1):
                for y in range(int(b[1] // 2), int(b[3] // 2) + 1): self.cells[(x, y)].append(i)
        self.places = [(p['latitude'], p['longitude'], p['nameascii'] if not p['name'] else p['name'], p['iso_a2'], p['pop_max']) for p in (f['properties'] for f in load('ne_10m_populated_places_simple'))]
    @staticmethod
    def polys(f):
        g = f['geometry']
        for poly in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else []):
            xs = [p[0] for p in poly[0]]; ys = [p[1] for p in poly[0]]
            yield (min(xs), min(ys), max(xs), max(ys)), poly
    @staticmethod
    def inside(x, y, ring):
        c, j = False, len(ring) - 1
        for i in range(len(ring)):
            xi, yi = ring[i][0], ring[i][1]; xj, yj = ring[j][0], ring[j][1]
            if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi: c = not c
            j = i
        return c
    def locate(self, lat, lng):
        """(country code, (state code, region name)); the nearest coast within 25 km for points just offshore."""
        cand = self.cells.get((int(lng // 2), int(lat // 2)), [])
        for i in cand:
            cc, reg, b, poly = self.admin[i]
            if b[0] <= lng <= b[2] and b[1] <= lat <= b[3] and self.inside(lng, lat, poly[0]) and not any(self.inside(lng, lat, h) for h in poly[1:]):
                return cc, reg
        best = (25, None)
        near = {i for dx in (-1, 0, 1) for dy in (-1, 0, 1) for i in self.cells.get((int(lng // 2) + dx, int(lat // 2) + dy), [])}
        for i in near:
            cc, reg, b, poly = self.admin[i]
            if lng < b[0] - .5 or lng > b[2] + .5 or lat < b[1] - .5 or lat > b[3] + .5: continue
            for p in poly[0][::2]:
                d = km(lat, lng, p[1], p[0])
                if d < best[0]: best = (d, (cc, reg))
        return best[1]
    def near(self, lat, lng, cc):
        best = (60, None)
        for a, b, n, c, pop in self.places:
            if c != cc or abs(a - lat) > .55 or abs(b - lng) > 1.1: continue
            d = km(lat, lng, a, b)
            if d < best[0]: best = (d, n)
        return best[1]
    def city(self, name, cc):
        m = [(pop, a, b) for a, b, n, c, pop in self.places if c == cc and norm(n) == norm(name)]
        return max(m)[1:] if m else None

# ------------------------------------------------------------------ OpenStreetMap
BAD_LEISURE = {'playground', 'park', 'nature_reserve', 'garden', 'water_park', 'swimming_pool', 'pitch', 'track', 'stadium'}
INDOOR_HINT = re.compile(r'boulder|kletter|climb|escalad|arrampic|bloc|klatre|klatter|kiipeily|klim|wspinacz|lezec|lezeni|maszo|rock ?gym|gym\b|halle|hall\b|wall|vertical|monte|クライミング|ボルダリング|클라이밍|攀岩|抱石', re.I)
INDOOR = re.compile(r'boulder(halle|welt|bar|raum|hal|gym|park|ing|s)|kletter(halle|zentrum|werk|arena|raum|box|keller|wand)|climbing (gym|wall|cent|club|hall|works|academy)|gym|rock ?gym|indoor|rocod|salle|bloc|block|arena|klatre(senter|hall|klub)|klättr|kiipeily|klim(hal|centrum|muur|zaal)|boulderhal|wspinacz|ściank|lezeck|sten[ay]|palestra|academia|muro|dome|wall|centre|center|zentrum|studio|factory|クライミング|ボルダリング|ジム|클라이밍|볼더|攀岩|抱石|скалодром', re.I)
CRAG = re.compile(r'falaise|sector|secteur|settore|crag|rocher|parete|falesia|klettergarten|klettersteig|ferrata|fels|felsen|escuela de escalada|cava|sasso|rocca|paroi|carri[eè]re|quarry|pe[ñn]a|cueva|grotta|grotte|canyon|gorge|boulders? field|pared|placche|monte|col d|sk[aá]l[ay]|steinbruch|bruch|turm|outcrop|bluff|cliff|mirador|barranco|ravin|aiguille|dalle', re.I)
NOT_GYM = re.compile(r'tae ?kwon|karate|judo|challenge course|climbing tower|coll[eè]ge|lyc[eé]e|school|schule|universit|high school|playground|spielplatz|zip ?line|rope(s)? course|accrobranche|hochseilgarten|kletterwald|waldseil', re.I)
CRAG_SITE = re.compile(r'camptocamp|thecrag|mountainproject|27crags|theuiaa|climbing-?guide|rockclimbing\.com|wikipedia|openbeta|ukclimbing|8a\.nu|climbfinder|escalade\.(fr|com)/falaise|ffcam|via-?ferrata|frankenjura|rockfax|planetgrimpe', re.I)
def osm_gyms():
    d = json.loads((RAW / 'osm.json').read_text(encoding='utf-8'))
    for e in d['elements']:
        t = e.get('tags', {})
        lat = e.get('lat') or e.get('center', {}).get('lat'); lng = e.get('lon') or e.get('center', {}).get('lon')
        if lat is None or not t.get('name'): continue
        sports = {x.strip() for x in re.split('[;,]', t.get('sport', ''))}
        if not sports & {'climbing', 'bouldering', 'indoor_climbing'}: continue
        leisure = t.get('leisure', '')
        # Crags, sectors, routes, boulders outdoors, via ferratas, training towers and anything closed.
        if t.get('natural') or t.get('climbing') in ('crag', 'area', 'sector', 'route', 'route_bottom', 'route_top', 'boulder', 'cliff', 'buttress', 'site', 'ice'): continue
        if any(k.startswith(('disused', 'abandoned', 'demolished', 'razed', 'was:', 'removed')) for k in t) or t.get('disused') == 'yes' or t.get('access') == 'no' or t.get('access') == 'private': continue
        if t.get('indoor') == 'no' or (t.get('outdoor') == 'yes' and not t.get('building') and t.get('indoor') != 'yes') or leisure in BAD_LEISURE or t.get('man_made') == 'tower': continue
        if t.get('amenity') in ('school', 'university', 'college', 'kindergarten', 'fire_station', 'parking') or t.get('tourism') in ('theme_park', 'camp_site', 'attraction', 'hotel', 'viewpoint', 'alpine_hut') or t.get('shop'): continue
        # A facility, not a rock: a sports centre, a building, marked indoor, or a climbing club with its own hall.
        facility = leisure in ('sports_centre', 'sports_hall', 'fitness_centre', 'climbing', 'climbing_gym') or t.get('building') or t.get('indoor') == 'yes' or t.get('amenity') in ('climbing_gym', 'gym')
        if not facility: continue
        # Big multi-sport centres only when climbing is clearly a main activity.
        if len(sports) > 3 and not INDOOR_HINT.search(t['name']): continue
        # A mapped crag is sometimes tagged like a gym: no outdoor-rock details, no crag names, and some sign of a real place.
        sure = t.get('indoor') == 'yes' or (leisure == 'sports_centre' and ('opening_hours' in t or 'phone' in t or 'contact:phone' in t) and ('addr:street' in t or 'website' in t or 'contact:website' in t))
        if not sure and any(k.startswith(('climbing:rock', 'climbing:quality', 'climbing:bolt', 'climbing:orientation', 'climbing:summit', 'climbing:crag', 'climbing:trad', 'climbing:multipitch', 'climbing:ice', 'rock')) for k in t) or t.get('surface') in ('rock', 'limestone', 'granite'): continue
        if not sure and CRAG.search(t['name']) and not INDOOR.search(t['name']): continue
        site = t.get('website') or t.get('contact:website') or t.get('url') or t.get('contact:facebook') or t.get('contact:instagram') or ''
        if CRAG_SITE.search(site): continue
        place = t.get('building') or t.get('indoor') == 'yes' or t.get('level') or site or any(k in t for k in ('opening_hours', 'phone', 'contact:phone', 'email', 'contact:email', 'addr:street', 'addr:housenumber', 'brand', 'fee'))
        weak = not place and not INDOOR.search(t['name'])  # kept only to position a verified gym
        if NOT_GYM.search(t['name']) or re.search(r'falaises?|sector|ferrata', t['name'], re.I): continue
        types = set()
        yes = lambda k: t.get(k) not in (None, 'no', '0')
        if yes('climbing:boulder') or 'bouldering' in sports or re.search(r'boulder|ボルダ|볼더|抱石|\bbloc\b', t['name'], re.I): types.add('bouldering')
        if yes('climbing:toprope'): types.add('top-rope')
        if yes('climbing:sport') or yes('climbing:lead'): types.add('lead')
        if yes('climbing:autobelay') or yes('climbing:auto_belay'): types.add('auto-belay')
        if yes('climbing:length') and 'bouldering' not in types: types.add('rope')
        fac = set()
        for k, v in (('climbing:moonboard', 'moonboard'), ('climbing:kilterboard', 'kilter'), ('climbing:kilter_board', 'kilter'), ('climbing:tensionboard', 'tension'), ('climbing:spraywall', 'spray'), ('climbing:hangboard', 'hangboard'), ('climbing:campus_board', 'campus'), ('sauna', 'sauna')):
            if yes(k): fac.add(v)
        if 'fitness' in sports or leisure == 'fitness_centre': fac.add('fitness')
        hn = re.split('[;,]', t.get('addr:housenumber', ''))[0].strip()
        street = ' '.join(x for x in (hn, t.get('addr:street', '')) if x)
        site = t.get('website') or t.get('contact:website') or t.get('url') or ''
        if site and not re.match(r'https?://', site): site = 'https://' + site
        if len(site) > 160 or ' ' in site: site = ''
        yield dict(weak=weak, id='osm-%s%d' % (e['type'][0], e['id']), name=(t.get('name:en') if not re.search(r'[A-Za-z]', t['name']) else None) or t['name'], local=t['name'] if t.get('name:en') and not re.search(r'[A-Za-z]', t['name']) else '',
                   operator=t.get('brand') or (t.get('operator') if len(t.get('operator', '')) < 40 else '') or '', lat=round(lat, 5), lng=round(lng, 5), city=t.get('addr:city') or t.get('addr:town') or t.get('addr:place') or '',
                   address=street, parts=(t.get('addr:street', ''), hn), postal=t.get('addr:postcode', ''), website=site, types=types, facilities=fac, grading=t.get('climbing:grade:system', ''), verified='', source='osm')
def rank(g): return (bool(g['website']), bool(g['address']), bool(g['city']), len(g['types']), g['id'].startswith('osm-w'))
def dedupe(gs):
    gs = sorted(gs, key=rank, reverse=True); cells, keep = defaultdict(list), []
    for g in gs:
        cx, cy = int(g['lat'] * 100), int(g['lng'] * 100); dup = None
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for h in cells[(cx + dx, cy + dy)]:
                    d = km(g['lat'], g['lng'], h['lat'], h['lng']); a, b = core(g['name']), core(h['name'])
                    if (d < .35 and (a == b or norm(g['name']) == norm(h['name']))) or (d < .12 and (a & b or not a or not b)) or (d < .04): dup = h
        if dup:
            dup['types'] |= g['types']; dup['facilities'] |= g['facilities']; dup.setdefault('aka', []).append(g['id'])
            for k in ('website', 'address', 'city', 'postal', 'operator'): dup[k] = dup[k] or g[k]
        else: keep.append(g); cells[(cx, cy)].append(g)
    return keep

# ------------------------------------------------------------------ verified operators
def postcode(a, cc):
    m = {'FR': r'\b(\d{5})\b', 'DE': r'\b(\d{5})\b', 'ES': r'\b(\d{5})\b', 'AT': r'\b(\d{4})\b', 'BE': r'\b(\d{4})\b', 'AU': r'\b(\d{4})\b(?!.*\d{4})', 'US': r'\b(\d{5})(?:-\d{4})?\s*$', 'GB': r'([A-Z]{1,2}\d[\dA-Z]? ?\d[A-Z]{2})', 'CA': r'([A-Z]\d[A-Z] ?\d[A-Z]\d)', 'IE': r'([A-Z]\d{2} ?[A-Z0-9]{4})'}.get(cc)
    r = re.search(m, a or '') if m else None
    return r.group(1) if r else ''
def verified():
    rows = []
    for g in json.loads((HERE / 'operators_us.json').read_text(encoding='utf-8')):
        rows.append(dict(id=g['id'], name=g['name'], operator=g['brand'], city=g['city'], region=g['state'], cc='US', address=g.get('address') or '', postal=postcode(g.get('address') or '', 'US'), website=g['website'], types=set(g['disciplines'] or []), verified='2026-11-27', facilities={f for f, k in (('moonboard', 'moonboard'), ('campus', 'campus board'), ('hangboard', 'hangboard'), ('fitness', 'fitness')) if any(k in a.lower() for a in g.get('amenities', []))}, grading='', source='operator', lat=None, lng=None))
    for line in (HERE / 'verified.tsv').read_text(encoding='utf-8').splitlines():
        if not line.strip() or line.startswith('#'): continue
        op, name, city, region, cc, addr, disc, page, read = [('' if x == '-' else x) for x in line.split('\t')]
        rows.append(dict(id='v-' + slug(cc + ' ' + name), name=name, operator=op, city=city, region=region, cc=cc, address=addr, postal=postcode(addr, cc), website=page, types={LETTER[x] for x in disc.split(',') if x}, verified=read, facilities=set(), grading='', source='operator', lat=None, lng=None))
    extra = HERE / 'reviewed.csv'
    if extra.exists():
        for r in csv.DictReader(extra.open(encoding='utf-8-sig')):
            rows.append(dict(id=r['gym_id'] or 'r-' + slug(r['country'] + ' ' + r['gym_name']), name=r['gym_name'], operator=r.get('operator_name', ''), city=r['city'], region=r.get('state_province', ''), cc=r['country'], address=r.get('address', ''), postal=r.get('postal_code', ''), website=r.get('website', ''), types={x for x in r.get('climbing_disciplines', '').split(';') if x in TYPES}, verified=r.get('last_verified', ''), facilities={x for x in r.get('facilities', '').split(';') if x in FACILITIES}, grading=r.get('grading_system', ''), source='reviewed', lat=float(r['latitude']) if r.get('latitude') else None, lng=float(r['longitude']) if r.get('longitude') else None))
    return rows
def host(u): return re.sub(r'^www\.', '', re.sub(r'^https?://', '', u or '').split('/')[0].lower())

GENERIC = set('the climbing climb gym gyms center centre indoor and fitness'.split())
STREET_STOP = set('street st road rd avenue ave av boulevard blvd drive dr lane way rue de la le les du des d l place allee straße strasse str north south east west unit suite building no calle via'.split())
def words(a): return {w for w in toks(a) if len(w) > 2 and not w.isdigit() and w not in STREET_STOP}
def number(a):
    m = re.search(r'\d+', a or ''); return m.group(0) if m else ''
def score(v, g, ctr, siblings=0):
    """How sure we are that an OpenStreetMap entry is this verified branch; 0 = not the same place."""
    if v['region'] and len(v['region']) <= 3 and g['region'][0] and g['region'][0] != v['region']: return 0
    dist = km(ctr[0], ctr[1], g['lat'], g['lng']) if ctr else None
    if dist is not None and dist > 45: return 0
    gn, go = toks(g['name']), toks(g['operator']) | toks(re.sub(r'[./-]', ' ', host(g['website'])))
    op = toks(v['operator']) - GENERIC or toks(v['operator'])
    vn = toks(v['name']) - GENERIC
    brand = op <= (gn | go)
    same_name = bool(vn) and vn <= gn
    url = bool(v['website'] and g['website']) and re.sub(r'^https?://(www\.)?', '', v['website']).rstrip('/') == re.sub(r'^https?://(www\.)?', '', g['website']).rstrip('/') and (g['website'].rstrip('/').count('/') > 2 or host(g['website']).count('.') > 1 + host(g['website']).startswith('www'))
    if not (brand or same_name or url): return 0
    sv, sg = words(v['address'].split(',')[0]) or words(v['address']), words(g['address'])
    street = bool(sv & sg) and (number(v['address']) == number(g['address']) or not number(g['address']) or len(sv & sg) > 1)
    if sv and sg and not (words(v['address']) & sg) and not url: return 0          # different streets
    pv, pg = norm(v['postal']).replace(' ', ''), norm(g['postal']).replace(' ', '')
    if pv and pg and pv != pg and not street and not url: return 0
    branch_v = vn - op - {'near'}                                                  # what tells this branch apart
    branch_g = gn - op - GENERIC - STOP - toks(v['city'])
    if branch_g and not (branch_g & (branch_v | words(v['address']) | toks(v['city']))) and not street and not url: return 0
    same_city = bool(v['city']) and norm(g['city']) == norm(v['city'])
    in_name = bool(v['city']) and toks(v['city']) <= gn
    exact = url or street or (pv and pv == pg) or (same_name and branch_v)
    if siblings and not exact: return 0   # two branches in this town and nothing says which one
    # Some evidence of WHICH branch: street, postcode, its own page, its name, or its town.
    near = dist is not None and dist < 15
    if not (url or street or (pv and pv == pg) or (same_name and branch_v) or same_city or in_name or near): return 0
    if not ctr and not (url or street or (pv and pv == pg) or same_city or (same_name and branch_v)): return 0
    return 6 * url + 5 * street + 3 * bool(pv and pv == pg) + 3 * bool(same_name and branch_v) + 2 * same_city + 1.5 * in_name + brand + (1 - min(dist, 30) / 30 if dist is not None else 0)

def merge(osm, ver, geo):
    """Give each verified location its OpenStreetMap position; best pairs first, each entry used once."""
    by_cc = defaultdict(list)
    for g in osm: by_cc[g['cc']].append(g)
    towns = Counter((v['operator'], norm(v['city'])) for v in ver)
    pairs, ctrs = [], {}
    for n, v in enumerate(ver):
        ctrs[n] = geo.city(v['city'], v['cc']) if v['city'] else None
        if v['cc'] == 'US' and ctrs[n]:  # the same town name in another state is another town
            loc = geo.locate(*ctrs[n])
            if loc and v['region'] and loc[1][0] != v['region']: ctrs[n] = None
        if v['lat'] is not None: continue
        for g in by_cc[v['cc']]:
            s = score(v, g, ctrs[n], towns[(v['operator'], norm(v['city']))] - 1)
            if s: pairs.append((s, n, g))
    pairs.sort(key=lambda p: -p[0])
    used, done = set(), {}
    for s, n, g in pairs:
        if n in done or g['id'] in used: continue
        # A weak match is only accepted if no other branch of this operator could claim the entry about as well.
        if s < 3 and sum(1 for s2, n2, g2 in pairs if g2 is g and n2 not in done and s2 > s - 1) > 1: continue
        done[n] = g; used.add(g['id'])
    for n, v in enumerate(ver):
        g, ctr = done.get(n), ctrs[n]
        if g:
            v.update(lat=g['lat'], lng=g['lng'], approx=False, aka=[g['id']] + g.get('aka', []))
            v['types'] |= g['types']; v['facilities'] |= g['facilities']
            for k in ('address', 'postal'): v[k] = v[k] or g[k]
            v['regname'] = g['region']; v['city'] = v['city'] or g['city']
        elif v['lat'] is None:
            v['regname'] = ('', '')
            if ctr:
                loc = geo.locate(*ctr)
                v.update(lat=round(ctr[0], 3), lng=round(ctr[1], 3), approx=True, regname=loc[1] if loc and loc[0] == v['cc'] else ('', ''))
        else:
            loc = geo.locate(v['lat'], v['lng']); v['regname'] = loc[1] if loc else ('', '')
    print('verified: %d matched to a position, %d at town level, %d without position' % (len(done), sum(1 for v in ver if v.get('approx')), sum(1 for v in ver if v['lat'] is None)))
    return [g for g in osm if g['id'] not in used]

# ------------------------------------------------------------------ outlines for the in-app map
def simplify(pts, eps):
    if len(pts) < 4: return pts
    stack, keep = [(0, len(pts) - 1)], {0, len(pts) - 1}
    while stack:
        a, b = stack.pop(); (x1, y1), (x2, y2) = pts[a], pts[b]; dm, im = 0, 0
        L = math.hypot(x2 - x1, y2 - y1)
        for i in range(a + 1, b):
            x, y = pts[i]
            d = math.hypot(x - x1, y - y1) if L == 0 else abs((y2 - y1) * x - (x2 - x1) * y + x2 * y1 - y2 * x1) / L
            if d > dm: dm, im = d, i
        if dm > eps: keep.add(im); stack += [(a, im), (im, b)]
    return [pts[i] for i in sorted(keep)]
def outlines(geo, ccs):
    def line(ring, eps):
        pts = simplify([(p[0], p[1]) for p in ring], eps)
        if len(pts) < 4: return None
        out, px, py = [], 0, 0
        for x, y in pts:  # 0.01 degree steps, delta coded
            ix, iy = round(x * 100), round(y * 100); out += [ix - px, iy - py]; px, py = ix, iy
        return out
    land = [l for cc, _, b, poly in geo.countries if (b[2] - b[0]) * (b[3] - b[1]) > .05 for l in [line(poly[0], .06)] if l]
    inner = [l for cc, _, b, poly in geo.admin if cc in {'US', 'CA', 'AU', 'MX', 'BR', 'DE', 'CN', 'IN', 'AT', 'CH'} and (b[2] - b[0]) * (b[3] - b[1]) > .2 for l in [line(poly[0], .09)] if l]
    return {'land': land, 'inner': inner}

# ------------------------------------------------------------------ main
def main():
    geo = Geo()
    osm, lost = [], 0
    for g in osm_gyms():
        loc = geo.locate(g['lat'], g['lng'])
        if not loc: lost += 1; continue
        g['cc'], g['region'] = loc
        # Number first in English- and French-speaking countries, after the street elsewhere.
        if g['address'] and g['cc'] not in ('US', 'CA', 'GB', 'IE', 'AU', 'NZ', 'ZA', 'SG', 'MY', 'IN', 'FR', 'LU', 'MA', 'TN', 'PH', 'HK', 'IL'): g['address'] = ' '.join(x for x in g['parts'] if x)
        osm.append(g)
    n0 = len(osm); osm = dedupe(osm)
    print('OpenStreetMap: %d facilities, %d after duplicates, %d with no country' % (n0, len(osm), lost))
    ver = verified(); ids = Counter(v['id'] for v in ver)
    assert not [i for i, c in ids.items() if c > 1], [i for i, c in ids.items() if c > 1]
    rest = merge(osm, ver, geo)
    # An unmatched OSM entry right beside a verified gym of the same operator is the same place.
    spots = defaultdict(list)
    for v in ver:
        if v['lat'] is not None and not v.get('approx'): spots[(int(v['lat'] * 20), int(v['lng'] * 20))].append(v)
    final = []
    for g in rest:
        twin = None
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for v in spots[(int(g['lat'] * 20) + dx, int(g['lng'] * 20) + dy)]:
                    if km(g['lat'], g['lng'], v['lat'], v['lng']) < .2 and (core(g['name']) & core(v['name']) or km(g['lat'], g['lng'], v['lat'], v['lng']) < .05): twin = v
        if g['weak']: continue
        if twin: twin.setdefault('aka', []).append(g['id'])
        else: final.append(g)
    for g in final:
        g['regname'] = g['region']; g['near'] = False
        if not g['city']:
            c = geo.near(g['lat'], g['lng'], g['cc'])
            if c: g['city'], g['near'] = c, True
    for v in ver: v['near'] = False
    gyms = sorted(ver + final, key=lambda g: (g['cc'], norm(g['name']), g['id']))
    for g in gyms:
        # A lone operator name equal to the gym's own name, or a club's legal name, adds nothing.
        if g['source'] == 'osm' and (norm(g['operator']) == norm(g['name'])): g['operator'] = ''
        g['operator'] = {'Boulderwelt': 'Boulderwelt', 'Movement Gyms': 'Movement', 'Touchstone Climbing': 'Touchstone'}.get(g['operator'], g['operator'])
    cc_list = [c for c, _ in Counter(g['cc'] for g in gyms).most_common()]
    ops = [o for o, n in Counter(g['operator'] for g in gyms if g['operator']).most_common() if n > 1]
    regs = {cc: sorted({(g['regname'][0], g['regname'][1]) for g in gyms if g['cc'] == cc and g['regname'][1]}, key=lambda r: norm(r[1])) for cc in cc_list}
    us = {r[0]: r[1] for r in regs.get('US', []) + regs.get('CA', []) + regs.get('AU', [])}
    for g in gyms:  # a state stated by the operator wins
        if g.get('region') and isinstance(g['region'], str) and g['cc'] in ('US', 'CA', 'AU'):
            m = [r for r in regs[g['cc']] if r[0] == g['region']]
            if m: g['regname'] = m[0]
    print('countries:', len(cc_list), 'gyms:', len(gyms), 'verified:', sum(1 for g in gyms if g['verified']), 'with exact position:', sum(1 for g in gyms if g['lat'] is not None and not g.get('approx')))
    print('top:', Counter(g['cc'] for g in gyms).most_common(32))
    print('types known:', sum(1 for g in gyms if g['types']), ' address:', sum(1 for g in gyms if g['address']), ' website:', sum(1 for g in gyms if g['website']), ' city near:', sum(1 for g in gyms if g['near']), ' no city:', sum(1 for g in gyms if not g['city']))
    if '--check' in sys.argv: return
    stamp = json.loads((RAW / 'osm.json').read_text(encoding='utf-8'))['stamp'][:10]
    version = max([stamp] + [g['verified'] for g in gyms])
    if '--rev' in sys.argv: version += '.' + sys.argv[sys.argv.index('--rev') + 1]
    (APP / 'c').mkdir(parents=True, exist_ok=True); OUT.mkdir(exist_ok=True)
    for f in (APP / 'c').glob('*.json'): f.unlink()
    dump = lambda p, d: p.write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    bits = lambda g: sum(1 << TYPES.index(t) for t in g['types'])
    index = {'format': 1, 'version': version, 'license': 'ODbL 1.0. Contains data © OpenStreetMap contributors', 'types': TYPES,
             'countries': [[cc, geo.names.get(cc, cc), sum(1 for g in gyms if g['cc'] == cc), [list(r) for r in regs[cc]]] for cc in cc_list], 'operators': ops,
             # id, name, country, region, city (leading ~ = nearest town, not the stated city), operator (index or text), lat, lng, type bits, flags (1 verified, 2 position is the town's, 4 training or boards), other ids
             'gyms': [[g['id'], g['name'], cc_list.index(g['cc']), regs[g['cc']].index(tuple(g['regname'])) if tuple(g['regname']) in regs[g['cc']] else -1, ('~' if g['near'] else '') + g['city'], (ops.index(g['operator']) if g['operator'] in ops else g['operator']) if g['operator'] else -1,
                       g['lat'] if g['lat'] is None else round(g['lat'], 4), g['lng'] if g['lng'] is None else round(g['lng'], 4), bits(g), (1 if g['verified'] else 0) | (2 if g.get('approx') else 0) | (4 if g['facilities'] - {'sauna', 'fitness'} else 0)] + ([g['aka']] if g.get('aka') else []) for g in gyms]}
    dump(APP / 'index.json', index)
    for cc in cc_list:
        d = {}
        for g in gyms:
            if g['cc'] != cc: continue
            x = {k: v for k, v in (('a', g['address']), ('p', g['postal']), ('w', g['website']), ('f', sorted(g['facilities'])), ('g', g['grading']), ('v', g['verified']), ('l', g.get('local', '')), ('s', g['source'] if g['source'] != 'osm' else '')) if v}
            if x: d[g['id']] = x
        dump(APP / 'c' / (cc + '.json'), d)
    dump(APP / 'version.json', {'format': 1, 'version': version, 'gyms': len(gyms)})
    dump(APP / 'world.json', outlines(geo, cc_list))
    # Open dataset (ODbL asks that the list itself stays available).
    cols = 'gym_id gym_name operator_name country state_province city city_is_nearest address postal_code latitude longitude position_is_town website logo_url gym_type climbing_disciplines grading_system facilities operating_status verification_status last_verified source other_ids'.split()
    def gtype(t):
        rope = t & {'top-rope', 'lead', 'rope', 'auto-belay'}
        return '' if not t else 'Mixed climbing facility' if rope and 'bouldering' in t else 'Bouldering' if not rope else 'Lead climbing' if t == {'lead'} else 'Top rope' if t == {'top-rope'} else 'Rope climbing'
    with (OUT / 'gyms.csv').open('w', encoding='utf-8-sig', newline='') as f:
        w = csv.writer(f); w.writerow(cols)
        for g in gyms: w.writerow([g['id'], g['name'], g['operator'], g['cc'], g['regname'][0] or g['regname'][1], g['city'], int(g['near']), g['address'], g['postal'], g['lat'] if g['lat'] is not None else '', g['lng'] if g['lng'] is not None else '', int(bool(g.get('approx'))), g['website'], '', gtype(g['types']), ';'.join(sorted(g['types'])), g['grading'], ';'.join(sorted(g['facilities'])), 'operating' if g['verified'] else 'unknown', 'verified' if g['verified'] else 'unverified', g['verified'], g['source'], ';'.join(g.get('aka', []))])
    dump(OUT / 'countries.json', [{'country': cc, 'name': geo.names.get(cc, cc), 'gyms': n} for cc, n in Counter(g['cc'] for g in gyms).most_common()])
    dump(OUT / 'operators.json', [{'operator_name': o, 'gyms': n, 'countries': sorted({g['cc'] for g in gyms if g['operator'] == o})} for o, n in Counter(g['operator'] for g in gyms if g['operator']).most_common()])
    print('wrote', version, *('%s %d KB' % (p.name, p.stat().st_size // 1024) for p in (APP / 'index.json', APP / 'world.json', OUT / 'gyms.csv')))

if __name__ == '__main__':
    main()

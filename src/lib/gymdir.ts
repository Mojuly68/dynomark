// Worldwide gym directory. The list ships with the app (public/gyms, built by gyms/build_gyms.py) and is loaded
// only when a gym screen opens. Newer lists can be published at UPDATE_URL without an app release; the newest
// one is kept in IndexedDB. Nothing about the climber is sent: it is a plain file download.
import { useEffect, useState } from 'react';
import type { Discipline, Gym, ID } from '../types';

const FORMAT = 1;
const LOCAL = import.meta.env.BASE_URL.replace(/\/?$/, '/') + 'gyms/';
/** Empty = no online updates. */
const UPDATE_URL = (import.meta.env.VITE_GYMS_URL as string | undefined) ?? 'https://dynomark-app.com/gyms/';
const CHECK_MS = 24 * 3600 * 1000;

export interface DirGym {
  id: ID;
  name: string;
  cc: string;
  /** State code where there is one (US, CA, AU) and region name. */
  regionCode: string;
  region: string;
  city: string;
  /** The city is the nearest town, not the stated one. */
  near: boolean;
  operator: string;
  lat: number | null;
  lng: number | null;
  /** The position is the town's, not the building's. */
  approx: boolean;
  types: Discipline[];
  verified: boolean;
  /** Has boards or a training area. */
  training: boolean;
  aka?: string[];
  /** Added by the climber on this device. */
  custom?: boolean;
  /** An outdoor crag or area the climber added. */
  outdoor?: boolean;
  /** Lower-case, accent-free text for search. */
  key: string;
}
export interface Country { cc: string; name: string; count: number; regions: { code: string; name: string }[] }
export interface Directory { version: string; countries: Country[]; gyms: DirGym[]; byId: Map<string, DirGym>; remote: boolean }
export interface GymDetails { a?: string; p?: string; w?: string; f?: string[]; g?: string; v?: string; l?: string; s?: string }

interface RawIndex { format: number; version: string; types: string[]; countries: [string, string, number, [string, string][]][]; operators: string[]; gyms: [string, string, number, number, string, number | string, number | null, number | null, number, number, string[]?][] }

export const normText = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ß/g, 'ss').replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function parseIndex(raw: RawIndex, remote: boolean): Directory {
  const countries = raw.countries.map(([cc, name, count, regions]) => ({ cc, name, count, regions: regions.map(([code, n]) => ({ code, name: n })) }));
  const gyms = raw.gyms.map((g): DirGym => {
    const c = countries[g[2]], r = g[3] >= 0 ? c.regions[g[3]] : undefined;
    const near = g[4].startsWith('~'), city = near ? g[4].slice(1) : g[4];
    const operator = typeof g[5] === 'string' ? g[5] : g[5] >= 0 ? raw.operators[g[5]] : '';
    return {
      id: g[0], name: g[1], cc: c.cc, regionCode: r?.code ?? '', region: r?.name ?? '', city, near, operator, lat: g[6], lng: g[7], approx: !!(g[9] & 2),
      // "rope" without a type says neither lead nor top rope, so it counts as a rope gym only.
      types: raw.types.filter((_, i) => g[8] & (1 << i)) as Discipline[], verified: !!(g[9] & 1), training: !!(g[9] & 4), aka: g[10],
      key: normText(g[1] + ' ' + operator + ' ' + city + ' ' + (r?.name ?? '') + ' ' + c.name),
    };
  });
  const byId = new Map(gyms.map((g) => [g.id, g]));
  gyms.forEach((g) => g.aka?.forEach((a) => { if (!byId.has(a)) byId.set(a, g); }));
  return { version: raw.version, countries, gyms, byId, remote };
}

// --- a tiny IndexedDB key-value store for downloaded lists ---------------------------------------------------
function db(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = indexedDB.open('dynomark.gyms', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
async function kvGet<T>(k: string): Promise<T | undefined> {
  try { const d = await db(); return await new Promise((ok) => { const q = d.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => ok(q.result as T); q.onerror = () => ok(undefined); }); } catch { return undefined; }
}
async function kvSet(k: string, v: unknown) {
  try { const d = await db(); await new Promise<void>((ok, no) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => ok(); t.onerror = () => no(t.error); }); } catch { /* no storage: the bundled list is used */ }
}

const valid = (x: unknown): x is RawIndex => !!x && (x as RawIndex).format === FORMAT && Array.isArray((x as RawIndex).gyms) && (x as RawIndex).gyms.length > 100;

let loading: Promise<Directory> | null = null;
/** The directory, loaded once per app run. */
export function loadDirectory(): Promise<Directory> {
  loading ??= (async () => {
    const [bundled, saved] = await Promise.all([fetch(LOCAL + 'index.json').then((r) => (r.ok ? r.json() : null)).catch(() => null), kvGet<RawIndex>('index')]);
    void checkForUpdate(saved?.version ?? bundled?.version ?? '');
    const useSaved = valid(saved) && (!valid(bundled) || saved.version > bundled.version);
    const raw = useSaved ? saved : bundled;
    if (!valid(raw)) { loading = null; throw new Error('The gym list could not be loaded.'); }
    return parseIndex(raw, useSaved);
  })();
  return loading;
}

/** At most once a day, quietly. A newer list is used from the next time the app opens. */
async function checkForUpdate(have: string) {
  if (!UPDATE_URL || import.meta.env.DEV) return;
  try {
    const last = Number(localStorage.getItem('dynomark.gyms.checked') || 0);
    if (Date.now() - last < CHECK_MS) return;
    localStorage.setItem('dynomark.gyms.checked', String(Date.now()));
    const head = await fetch(UPDATE_URL + 'version.json', { cache: 'no-store', credentials: 'omit' });
    if (!head.ok) return;
    const v = (await head.json()) as { format: number; version: string };
    if (v.format !== FORMAT || !(v.version > have)) return;
    const raw = await (await fetch(UPDATE_URL + 'index.json?v=' + encodeURIComponent(v.version), { credentials: 'omit' })).json();
    if (valid(raw) && raw.version === v.version) { await kvSet('index', raw); await kvSet('details', {}); }
  } catch { /* offline, or no published list yet */ }
}

const details = new Map<string, Promise<Record<string, GymDetails>>>();
/** Address, website and facilities for one gym; loaded per country when first needed. */
export async function gymDetails(g: DirGym, dir: Directory): Promise<GymDetails> {
  if (g.custom) return {};
  if (!details.has(g.cc)) {
    const file = 'c/' + g.cc + '.json';
    details.set(g.cc, (async () => {
      if (dir.remote) {
        const saved = (await kvGet<Record<string, Record<string, GymDetails>>>('details')) ?? {};
        if (saved[g.cc]) return saved[g.cc];
        try { const j = await (await fetch(UPDATE_URL + file + '?v=' + encodeURIComponent(dir.version), { credentials: 'omit' })).json(); await kvSet('details', { ...saved, [g.cc]: j }); return j; } catch { /* fall back to the bundled file */ }
      }
      return fetch(LOCAL + file).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    })());
  }
  return (await details.get(g.cc)!)[g.id] ?? {};
}

/** React hook: undefined while loading, null if it failed. */
export function useDirectory() {
  const [dir, setDir] = useState<Directory | null | undefined>(undefined);
  useEffect(() => { let alive = true; loadDirectory().then((d) => { if (alive) setDir(d); }).catch(() => { if (alive) setDir(null); }); return () => { alive = false; }; }, []);
  return dir;
}

/** Snapshot kept with the climber's own data, so a chosen gym always has its name, even offline or after it leaves the list. */
export function toGym(g: DirGym, x: GymDetails = {}): Gym {
  return {
    id: g.id, name: g.name, brand: g.operator || 'Independent', city: g.city, state: g.regionCode || '', region: g.region || undefined, country: g.cc,
    address: x.a || undefined, postal: x.p || undefined, website: x.w ?? '', disciplines: g.types.length ? g.types : null, disciplinesSource: g.types.length && g.verified ? 'gym-site' : null,
    amenities: [], facilities: x.f, lat: g.lat ?? undefined, lng: g.lng ?? undefined, approx: g.approx || undefined, near: g.near || undefined,
    verified: x.v || undefined, listed: g.verified ? 'operator' : 'osm',
  };
}

/** "Berlin, Germany" / "Oakland, CA". Country is left out when it is the climber's own. */
const names = typeof Intl !== 'undefined' && 'DisplayNames' in Intl ? new Intl.DisplayNames(['en'], { type: 'region' }) : null;
export const countryName = (cc: string) => { try { return names?.of(cc) ?? cc; } catch { return cc; } };
export function placeLine(g: { city: string; near?: boolean; state?: string; regionCode?: string; region?: string; cc?: string; country?: string }, homeCc?: string) {
  const cc = g.cc ?? g.country ?? '';
  const st = g.regionCode ?? g.state ?? '';
  const first = (g.near && g.city ? 'Near ' : '') + (g.city || g.region || '');
  return [first, st !== first ? st : '', cc && cc !== homeCc ? countryName(cc) : ''].filter(Boolean).join(', ');
}

export type GymFilter = 'bouldering' | 'rope' | 'lead' | 'top-rope' | 'training';
export const GYM_FILTERS: { id: GymFilter; label: string }[] = [{ id: 'bouldering', label: 'Bouldering' }, { id: 'rope', label: 'Rope climbing' }, { id: 'lead', label: 'Lead' }, { id: 'top-rope', label: 'Top rope' }, { id: 'training', label: 'Training' }];
export function passes(g: DirGym, f: Set<GymFilter>) {
  for (const k of f) {
    if (k === 'training') { if (!g.training) return false; }
    else if (k === 'rope') { if (!g.types.some((t) => (t as string) === 'rope' || t === 'lead' || t === 'top-rope' || t === 'auto-belay')) return false; }
    else if (!g.types.includes(k)) return false;
  }
  return true;
}

export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const p = Math.PI / 180;
  const h = 0.5 - Math.cos((bLat - aLat) * p) / 2 + (Math.cos(aLat * p) * Math.cos(bLat * p) * (1 - Math.cos((bLng - aLng) * p))) / 2;
  return 12742 * Math.asin(Math.sqrt(Math.max(0, h)));
}
export function fmtDistance(km: number, units: 'lb' | 'kg', approx = false) {
  const v = units === 'lb' ? km / 1.609344 : km, u = units === 'lb' ? ' mi' : ' km';
  return (approx ? '≈' : '') + (v < 0.2 ? '<0.2' : v < 10 ? v.toFixed(1) : String(Math.round(v))) + u;
}

/** Best matches first: name starts with the words, then names containing them, then place or operator. */
export function searchGyms(list: DirGym[], q: string, boost: (g: DirGym) => number = () => 0): DirGym[] {
  const words = normText(q).split(' ').filter(Boolean);
  if (!words.length) return [];
  const joined = words.join(' ');
  return list.map((g) => {
    const k = ' ' + g.key;
    // Words match from their start ("berlin" is not in "Überlingen"); scripts without spaces match anywhere.
    if (!words.every((w) => (/^[a-z0-9]+$/.test(w) ? k.includes(' ' + w) : g.key.includes(w)))) return null;
    const n = normText(g.name);
    const s = (n.startsWith(joined) ? 6 : 0) + (n.includes(joined) ? 3 : 0) + words.filter((w) => (' ' + n).includes(' ' + w)).length + (g.verified ? 0.5 : 0) + boost(g);
    return { g, s };
  }).filter((x): x is { g: DirGym; s: number } => !!x).sort((a, b) => b.s - a.s || a.g.name.localeCompare(b.g.name)).map((x) => x.g);
}

const generic = new Set('climbing climb gym gyms the centre center boulder bouldering boulders halle boulderhalle kletterhalle escalade salle wall walls indoor rock de la le and'.split(' '));
const core = (s: string) => new Set(normText(s).split(' ').filter((w) => w && !generic.has(w)));
/** Gyms that may be the same as one being added: similar name in the same town, same street address, or within 300 m. */
export function possibleDuplicates(list: DirGym[], n: { name: string; cc: string; city: string; address?: string; lat?: number; lng?: number }, addressOf?: (g: DirGym) => string | undefined): DirGym[] {
  const a = core(n.name), full = normText(n.name), city = normText(n.city), addr = normText(n.address ?? '');
  return list.filter((g) => {
    if (g.cc !== n.cc) return false;
    if (n.lat != null && n.lng != null && g.lat != null && g.lng != null && !g.approx && distanceKm(n.lat, n.lng, g.lat, g.lng) < 0.3) return true;
    const gAddr = normText(addressOf?.(g) ?? '');
    if (addr.length > 6 && gAddr.length > 6 && (gAddr.includes(addr) || addr.includes(gAddr))) return true;
    const sameCity = !city || normText(g.city) === city || g.key.includes(city);
    if (!sameCity) return false;
    const b = core(g.name);
    if (normText(g.name) === full) return true;
    const shared = [...a].filter((w) => b.has(w)).length;
    return a.size > 0 && b.size > 0 && shared / Math.min(a.size, b.size) >= 0.6;
  }).slice(0, 6);
}

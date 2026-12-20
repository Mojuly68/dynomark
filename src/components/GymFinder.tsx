import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { BadgeCheck, Check, ChevronLeft, ChevronRight, LocateFixed, Map as MapIcon, Mountain, Search, Star, X } from 'lucide-react';
import { useStore } from '../store/Store';
import { useToast } from './Toast';
import { Button, Chip, Empty, cx, inputCls } from './ui';
import { DISCIPLINE_LABEL } from '../data/gyms';
import { rememberGym, toggleFavorite } from '../store/actions';
import { GYM_FILTERS, countryName, distanceKm, fmtDistance, gymDetails, normText, passes, placeLine, searchGyms, toGym, useDirectory, type DirGym, type Directory, type GymFilter } from '../lib/gymdir';
import { currentPlace, locationMessage, type Place } from '../lib/location';
import type { Gym, ID } from '../types';

const GymMap = lazy(() => import('./GymMap').then((m) => ({ default: m.GymMap })));

type Tab = 'mine' | 'near' | 'browse' | 'map';
const PAGE = 30;

/** A saved or own gym in the shape the lists use. */
const fromGym = (g: Gym): DirGym => ({ id: g.id, name: g.name, cc: g.country ?? 'US', regionCode: g.state ?? '', region: g.region ?? '', city: g.city, near: !!g.near, operator: g.brand === 'Custom' || g.brand === 'Independent' ? '' : g.brand, lat: g.lat ?? null, lng: g.lng ?? null, approx: !!g.approx, types: g.disciplines ?? [], verified: g.listed === 'operator' || !!g.verified || (!g.custom && !g.listed), training: !!g.facilities?.length, custom: g.custom, outdoor: g.outdoor, key: normText([g.name, g.brand, g.city, g.region ?? g.state ?? ''].join(' ')) });

/** What gets stored when a directory gym is chosen: the directory's facts plus anything the app already knew. */
export function snapshot(g: DirGym, x: Parameters<typeof toGym>[1], known?: Gym): Gym {
  const s = toGym(g, x);
  return known ? { ...known, ...s, address: s.address ?? known.address, website: s.website || known.website, disciplines: s.disciplines ?? known.disciplines, disciplinesSource: s.disciplines ? s.disciplinesSource : known.disciplinesSource, amenities: known.amenities, description: known.description } : s;
}

/** Saves a gym from the worldwide list with the climber's data, then runs `then` with its id. */
export function useChooseGym() {
  const { gymById, update } = useStore();
  return async (g: DirGym, dir: Directory | null | undefined, then: (id: ID) => void) => {
    if (!g.custom && dir) {
      const d = dir.byId.get(g.id) ?? g;
      const known = gymById(g.id);
      update((x) => rememberGym(x, snapshot(d, {}, known)));
      void gymDetails(d, dir).then((det) => { if (Object.keys(det).length) update((x) => rememberGym(x, snapshot(d, det, known))); });
    }
    then(g.id);
  };
}

/** Search, My Gyms, Nearby, Browse and Map over the worldwide directory. */
export function GymFinder({ value, onPick, onAdd, startTab }: { value?: ID | null; onPick: (id: ID) => void; onAdd?: (name: string, outdoor?: boolean) => void; startTab?: Tab }) {
  const { data, gyms, gymById, update } = useStore();
  const toast = useToast();
  const dir = useDirectory();
  const choose = useChooseGym();
  const fav = useMemo(() => new Set(data.settings.favorites), [data.settings.favorites]);
  const cur = gymById(data.settings.currentGymId);
  const homeCc = cur ? cur.country ?? 'US' : undefined;
  const [tab, setTab] = useState<Tab>(startTab ?? (fav.size || data.sessions.length || data.customGyms.length ? 'mine' : 'browse'));
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState<Set<GymFilter>>(new Set());
  const [shown, setShown] = useState(PAGE);
  const [place, setPlace] = useState<Place | null>(null);
  const [locating, setLocating] = useState(false);
  const [cc, setCc] = useState<string | null>(homeCc ?? null);
  const [region, setRegion] = useState<string | null>(cur?.region ?? null);
  const [picked, setPicked] = useState<DirGym[]>([]);
  useEffect(() => { setShown(PAGE); }, [q, tab, cc, region, filters]);

  const visits = useMemo(() => {
    const m = new Map<string, number>();
    data.sessions.forEach((s) => m.set(s.gymId, (m.get(s.gymId) ?? 0) + 1));
    return m;
  }, [data.sessions]);
  const custom = useMemo(() => data.customGyms.map(fromGym), [data.customGyms]);
  const all = useMemo(() => [...custom, ...(dir ? dir.gyms : gyms.filter((g) => !g.custom).map(fromGym))], [custom, dir, gyms]);
  const byId = useMemo(() => new Map(all.map((g) => [g.id, g])), [all]);
  const mine = useMemo(() => {
    const ids = Array.from(new Set([...data.settings.favorites, ...data.customGyms.map((g) => g.id), ...visits.keys()]));
    return ids.map((id) => { const s = gymById(id); return byId.get(id) ?? (s ? fromGym(s) : undefined); }).filter((g): g is DirGym => !!g)
      .sort((a, b) => Number(fav.has(b.id)) - Number(fav.has(a.id)) || (visits.get(b.id) ?? 0) - (visits.get(a.id) ?? 0) || a.name.localeCompare(b.name));
  }, [data.settings.favorites, data.customGyms, visits, byId, gymById, fav]);
  const mineIds = useMemo(() => new Set(data.settings.favorites), [data.settings.favorites]);

  const locate = async () => {
    setLocating(true);
    try { setPlace(await currentPlace()); } catch (e) { toast(locationMessage(e)); } finally { setLocating(false); }
  };
  const openTab = (t: Tab) => { setTab(t); setQ(''); setPicked([]); if (t === 'near' && !place) void locate(); };

  const ok = (g: DirGym) => passes(g, filters);
  const term = q.trim();
  const results = useMemo(() => (term ? searchGyms(all, term, (g) => (fav.has(g.id) || visits.has(g.id) ? 3 : 0) + (g.cc === homeCc ? 1 : 0)).filter(ok) : []), [term, all, filters, fav, visits, homeCc]); // eslint-disable-line
  const nearby = useMemo(() => (place ? all.filter((g) => g.lat != null && g.lng != null && ok(g)).map((g) => ({ g, d: distanceKm(place.lat, place.lng, g.lat as number, g.lng as number) })).sort((a, b) => a.d - b.d).slice(0, 120) : []), [place, all, filters]); // eslint-disable-line
  const country = dir?.countries.find((c) => c.cc === cc);
  const inCountry = useMemo(() => (cc ? all.filter((g) => g.cc === cc && ok(g)) : []), [all, cc, filters]); // eslint-disable-line
  const regions = useMemo(() => {
    const m = new Map<string, number>();
    inCountry.forEach((g) => { if (g.region) m.set(g.region, (m.get(g.region) ?? 0) + 1); });
    return Array.from(m.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [inCountry]);
  const askRegion = inCountry.length > 25 && regions.length > 1;
  const list = useMemo(() => inCountry.filter((g) => !askRegion || !region || g.region === region).sort((a, b) => (a.city || 'zz').localeCompare(b.city || 'zz') || a.name.localeCompare(b.name)), [inCountry, askRegion, region]);

  const row = (g: DirGym, dist?: number) => {
    const isFav = fav.has(g.id), n = visits.get(g.id);
    return (
      <li key={g.id} className={cx('flex items-center gap-1 rounded-2xl border', g.id === value ? 'border-accent/60 bg-accent/10' : 'border-line bg-bg')}>
        <button type="button" onClick={() => void choose(g, dir, onPick)} className="flex min-h-15 min-w-0 flex-1 items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left">
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex items-center gap-1.5">{g.outdoor && <Mountain size={15} className="shrink-0 text-route" aria-hidden="true" />}<b className="min-w-0 text-[15px] leading-snug">{g.name}</b>{g.verified && <BadgeCheck size={15} className="shrink-0 text-route" aria-label="Confirmed on the gym's website" />}</span>
            <span className="text-xs text-muted">{[placeLine(g, homeCc), g.operator && !g.name.toLowerCase().includes(g.operator.toLowerCase()) ? g.operator : '', g.custom ? (g.outdoor ? 'Outdoors, added by you' : 'Added by you') : ''].filter(Boolean).join(' · ')}</span>
            {(g.types.length > 0 || dist != null || n) && <span className="text-xs text-muted">{[dist != null ? fmtDistance(dist, data.settings.units, g.approx) : '', g.types.map((t) => DISCIPLINE_LABEL[t] ?? t).join(', '), n ? n + (n === 1 ? ' visit' : ' visits') : ''].filter(Boolean).join(' · ')}</span>}
          </span>
          {g.id === value && <Check size={18} className="shrink-0 text-route" aria-label="Selected" />}
        </button>
        <button type="button" aria-pressed={isFav} aria-label={(isFav ? 'Remove ' : 'Add ') + g.name + (isFav ? ' from My Gyms' : ' to My Gyms')} onClick={() => void choose(g, dir, () => update((d) => toggleFavorite(d, g.id)))} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl">
          <Star size={20} className={isFav ? 'text-[#E0A800]' : 'text-muted'} fill={isFav ? '#FFC94A' : 'none'} aria-hidden="true" />
        </button>
      </li>
    );
  };
  const paged = (items: DirGym[], dist?: (g: DirGym) => number | undefined, grouped = false) => {
    let city = '';
    return (
      <>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {items.slice(0, shown).map((g) => {
            const head = grouped && (g.city || 'Other') !== city ? (city = g.city || 'Other') : '';
            return <FragmentRow key={g.id} head={head}>{row(g, dist?.(g))}</FragmentRow>;
          })}
        </ul>
        {items.length > shown && <More onMore={() => setShown((n) => n + PAGE)} left={items.length - shown} />}
      </>
    );
  };
  const addRow = onAdd && (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={() => onAdd(term)} className="min-h-12 rounded-2xl border border-dashed border-line px-4 py-2.5 text-sm font-semibold text-route">Can’t find your gym? Add it</button>
      <button type="button" onClick={() => onAdd(term, true)} className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-dashed border-line px-4 py-2.5 text-sm font-semibold text-route"><Mountain size={17} aria-hidden="true" />Climbing outside? Add a crag</button>
    </div>
  );
  const tabs: [Tab, string][] = [['mine', 'My Gyms'], ['near', 'Nearby'], ['browse', 'Browse'], ['map', 'Map']];
  const showFilters = !!term || tab !== 'mine';

  return (
    <div className="flex flex-col gap-3">
      <label className="relative block">
        <span className="sr-only">Search gyms worldwide by name, city, state, country or chain</span>
        <Search size={18} className="pointer-events-none absolute left-3.5 top-[15px] text-muted" aria-hidden="true" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={dir ? 'Search ' + dir.gyms.length.toLocaleString() + ' gyms worldwide' : 'Search gyms'} className={cx(inputCls, 'pl-10')} autoCorrect="off" spellCheck={false} />
      </label>
      {!term && (
        <div role="group" aria-label="Show" className="grid grid-cols-4 gap-1 rounded-xl bg-surface-2 p-[3px]">
          {tabs.map(([v, l]) => <button key={v} type="button" aria-pressed={tab === v} onClick={() => openTab(v)} className={cx('min-h-10 rounded-[9px] px-1 text-[13px] font-semibold leading-tight', tab === v ? 'bg-ink text-bg' : 'text-muted')}>{l}</button>)}
        </div>
      )}
      {showFilters && (
        <div role="group" aria-label="Filter by climbing type" className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 duo:mx-0 duo:px-0">
          {GYM_FILTERS.map((f) => <Chip key={f.id} selected={filters.has(f.id)} onClick={() => setFilters((s) => { const n = new Set(s); if (n.has(f.id)) n.delete(f.id); else n.add(f.id); return n; })}>{f.label}</Chip>)}
        </div>
      )}
      {filters.size > 0 && showFilters && <p className="m-0 text-xs text-muted">Only gyms whose climbing types are listed. Many gyms don’t list theirs.</p>}
      {dir === undefined && !term && tab !== 'mine' && <div role="status" className="py-8 text-center text-sm text-muted">Loading gyms…</div>}
      {dir === null && <p className="m-0 text-sm text-muted">The worldwide list couldn’t be loaded. Your own gyms still work.</p>}

      {term ? (
        <>
          <p aria-live="polite" className="m-0 text-xs text-muted">{results.length} match{results.length === 1 ? '' : 'es'}</p>
          {paged(results)}
          {addRow}
        </>
      ) : tab === 'mine' ? (
        <>
          {mine.length ? <ul className="m-0 flex list-none flex-col gap-1.5 p-0" aria-label="My Gyms">{mine.map((g) => row(g))}</ul> : <Empty title="No gyms yet" body="Search, browse or use Nearby, then tap the star to keep your regular gyms here." />}
          {addRow}
        </>
      ) : tab === 'near' ? (
        place ? (
          <>
            {nearby.length && nearby[0].d > 80 ? <p className="m-0 text-sm text-muted">No listed gym within {fmtDistance(80, data.settings.units)}. Closest ones:</p> : null}
            {paged(nearby.map((n) => n.g), (g) => nearby.find((n) => n.g === g)?.d)}
            {addRow}
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-[18px] border border-dashed border-line px-5 py-7 text-center">
            <LocateFixed size={26} className="text-route" aria-hidden="true" />
            <p className="m-0 max-w-xs text-sm text-muted">Find gyms near you. Your location is only used on this phone and isn’t saved.</p>
            <Button variant="primary" disabled={locating} onClick={() => void locate()}>{locating ? 'Finding you…' : 'Use my location'}</Button>
          </div>
        )
      ) : tab === 'map' ? (
        dir && (
          <>
            <Suspense fallback={<div className="h-[46dvh] min-h-[320px] rounded-[20px] border border-line" />}>
              <GymMap gyms={all.filter(ok)} mine={mineIds} start={place ?? (cur?.lat != null && cur.lng != null ? { lat: cur.lat, lng: cur.lng } : null)} onPick={setPicked} />
            </Suspense>
            {picked.length > 0 ? (
              <div className="flex flex-col gap-1.5">
                <span className="flex items-center justify-between text-xs text-muted">{picked.length === 1 ? 'Selected gym' : picked.length + ' gyms here'}<button type="button" aria-label="Clear selection" onClick={() => setPicked([])} className="flex h-9 w-9 items-center justify-center"><X size={16} aria-hidden="true" /></button></span>
                <ul className="m-0 flex list-none flex-col gap-1.5 p-0">{picked.slice(0, 12).map((g) => row(g))}</ul>
              </div>
            ) : <p className="m-0 flex items-center gap-1.5 text-xs text-muted"><MapIcon size={14} aria-hidden="true" />Pinch to zoom, tap a pin. Yellow: My Gyms. Lime: confirmed. Blue: not confirmed yet.</p>}
          </>
        )
      ) : dir && (
        !country ? (
          <ul className="m-0 grid list-none grid-cols-1 gap-1.5 p-0 sm:grid-cols-2 duo:grid-cols-1">
            {dir.countries.slice().sort((a, b) => countryName(a.cc).localeCompare(countryName(b.cc))).map((c) => (
              <li key={c.cc}><button type="button" onClick={() => { setCc(c.cc); setRegion(null); }} className="flex min-h-12 w-full items-center gap-3 rounded-2xl border border-line bg-bg px-3.5 text-left"><span className="flex-1 text-[15px] font-semibold">{countryName(c.cc)}</span><span className="font-mono text-xs text-muted">{c.count}</span><ChevronRight size={16} className="text-muted" aria-hidden="true" /></button></li>
            ))}
          </ul>
        ) : askRegion && !region ? (
          <>
            <Back onClick={() => setCc(null)} label="All countries" title={countryName(country.cc)} n={inCountry.length} />
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {regions.map(([r, n]) => <li key={r}><button type="button" onClick={() => setRegion(r)} className="flex min-h-12 w-full items-center gap-3 rounded-2xl border border-line bg-bg px-3.5 text-left"><span className="flex-1 text-[15px] font-semibold">{r}</span><span className="font-mono text-xs text-muted">{n}</span><ChevronRight size={16} className="text-muted" aria-hidden="true" /></button></li>)}
            </ul>
          </>
        ) : (
          <>
            <Back onClick={() => { if (askRegion) setRegion(null); else setCc(null); }} label={askRegion ? countryName(country.cc) : 'All countries'} title={askRegion ? region ?? '' : countryName(country.cc)} n={list.length} />
            {list.length === 0 && <p className="m-0 text-sm text-muted">No gyms here{filters.size ? ' with those filters' : ''} yet.</p>}
            {paged(list, undefined, true)}
            {addRow}
          </>
        )
      )}
      <p className="m-0 text-[11px] leading-relaxed text-muted">Gym list: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">OpenStreetMap contributors</a> (ODbL) and the gyms’ own websites (✓). Unconfirmed details can be out of date, so check before you travel.</p>
    </div>
  );
}

function FragmentRow({ head, children }: { head: string; children: React.ReactNode }) {
  return head ? <><li className="mt-1.5 px-1 text-xs font-bold uppercase tracking-[0.08em] text-muted">{head}</li>{children}</> : <>{children}</>;
}
function Back({ onClick, label, title, n }: { onClick: () => void; label: string; title: string; n: number }) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={onClick} className="flex min-h-10 items-center gap-1 rounded-xl border border-line px-2.5 text-[13px] font-semibold"><ChevronLeft size={16} aria-hidden="true" />{label}</button>
      <b className="min-w-0 flex-1 truncate text-[15px]">{title}</b><span className="font-mono text-xs text-muted">{n}</span>
    </div>
  );
}
/** Loads the next page when it scrolls into view; also a button. */
function More({ onMore, left }: { onMore: () => void; left: number }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) onMore(); }, { rootMargin: '300px' });
    io.observe(el);
    return () => io.disconnect();
  }, [onMore]);
  return <button ref={ref} type="button" onClick={onMore} className="min-h-11 text-[13px] font-semibold text-route">Show more ({left})</button>;
}

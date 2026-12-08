// Find partners: listed climbers 18+ near me, ranked by how well we'd fit. Opt-in on both sides.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bookmark, SlidersHorizontal, UserRound } from 'lucide-react';
import { useCrew } from '../crew/CrewProvider';
import { DemoNote } from '../crew/ui';
import { Button, Chip, Empty, H1, Segmented, Sheet, cx, inputCls } from '../components/ui';
import { useToast } from '../components/Toast';
import { href, navigate } from '../lib/router';
import { useStore } from '../store/Store';
import { usePartners } from '../partners/api';
import { ProGate, usePro } from '../lib/pro';
import { filterCount, match, noFilters, passes, sortClimbers, unmet, type Filters, type PartnerType, type SortBy } from '../partners/match';
import { DAYS, DISCIPLINES, FREQUENCIES, LEVELS, NEEDS, RADII, STATUSES, TIMES, type Climber, type PartnerProfile } from '../partners/model';
import { Chips, ClimberCard, CrewTabs, GradeSelect, Pick, SafetyNote, radiusText } from '../partners/ui';

const FILTERS_KEY = 'dynomark.partners.filters';
const readFilters = (): Filters => { try { return { ...noFilters(), ...JSON.parse(localStorage.getItem(FILTERS_KEY) ?? '{}') }; } catch { return noFilters(); } };
const SORTS: { value: SortBy; label: string }[] = [{ value: 'match', label: 'Best match' }, { value: 'distance', label: 'Closest' }, { value: 'gym', label: 'Same gym' }, { value: 'grades', label: 'Similar grades' }, { value: 'active', label: 'Recently active' }];
const TYPES: { id: PartnerType; label: string }[] = [
  { id: 'similar', label: 'Similar level' }, { id: 'stronger', label: 'More experienced' }, { id: 'beginner-friendly', label: 'Beginner-friendly' },
  { id: 'regular', label: 'Regular partner' }, { id: 'casual', label: 'Casual' }, { id: 'training', label: 'Training partner' },
];

export function PartnerFind() {
  const crew = useCrew();
  const api = usePartners();
  const toast = useToast();
  const { data } = useStore();
  const { isPro } = usePro();
  const units = data.settings.units;
  const [mine, setMine] = useState<PartnerProfile | null | undefined>(undefined);
  const [list, setList] = useState<Climber[]>([]);
  const [page, setPage] = useState(0);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<Filters>(readFilters);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(false);
  const [view, setView] = useState<'all' | 'saved'>('all');
  const [saved, setSaved] = useState<string[]>([]);

  useEffect(() => { if (api) setSaved(api.saved()); }, [api]);
  useEffect(() => { try { localStorage.setItem(FILTERS_KEY, JSON.stringify(filters)); } catch { /* ignore */ } }, [filters]);
  useEffect(() => {
    if (!api) return;
    api.mine().then(async (m) => {
      // Find partners is part of Pro. When Pro ends, the profile stops being listed (it's kept, ready for later).
      if (m && m.listed && !isPro) { m = { ...m, listed: false }; await api.save(m).catch(() => undefined); }
      setMine(m);
    }).catch(() => setMine(null));
  }, [api, isPro]);

  const ready = isPro && !!mine && mine.adult && mine.listed;
  // The server returns everyone within the larger of my radius and the distance filter; the filter narrows it here.
  const maxKm = Math.max(filters.maxKm ?? 0, mine?.gyms.radius ?? 25);
  const load = useCallback(async (pg: number) => {
    if (!api || !ready) return;
    setLoading(true);
    try {
      const r = await api.find({ near: mine!.near, maxKm: Math.round(Math.max(maxKm, 5)), page: pg });
      setList((l) => (pg === 0 ? r.climbers : [...l, ...r.climbers.filter((c) => !l.some((x) => x.id === c.id))]));
      setMore(r.more); setPage(pg);
    } catch (e) { toast(e instanceof Error ? e.message : "Couldn't load climbers."); }
    finally { setLoading(false); }
  }, [api, ready, mine, maxKm, toast]);
  useEffect(() => { void load(0); }, [load]);

  const rows = useMemo(() => {
    if (!mine) return [];
    const base = list.filter((c) => (view === 'saved' ? saved.includes(c.id) : true));
    const ok = base.filter((c) => passes(c, filters, mine) && !unmet(c.p, mine));
    return sortClimbers(ok.map((c) => ({ c, m: match(mine, c.p, c.km) })), filters.sort, mine);
  }, [list, filters, mine, view, saved]);

  if (!crew || crew.status !== 'ready') return <Empty title="Join Crew first" body="Find partners is part of Crew." action={<Button variant="primary" onClick={() => navigate('/crew')}>Open Crew</Button>} />;
  if (!api || mine === undefined) return <div role="status" className="py-16 text-center text-sm text-muted">Loading…</div>;

  const head = (
    <>
      <div className="flex items-center gap-2">
        <div className="flex-1"><H1>Find partners</H1></div>
        <a href={href('/crew/me')} aria-label="My climber profile" className="flex h-11 w-11 items-center justify-center rounded-full bg-surface text-ink"><UserRound size={20} aria-hidden="true" /></a>
      </div>
      <CrewTabs at="find" />
      {crew.mode === 'demo' && <DemoNote />}
    </>
  );

  if (!isPro) {
    return (
      <div className="flex flex-col gap-4">
        {head}
        <ProGate title="Find climbing partners with Pro" body="Climbers 18 and older near your gym, matched on grades, gyms, schedule and how you like to climb. Send a request with a short intro line, then invite your crew to climb. Answering requests and invites you receive stays free.">
          {mine?.done.length ? <p className="m-0 text-xs text-muted">Your climber profile is saved{mine.listed ? '' : ' and hidden'}. It comes back when you have Pro.</p> : null}
        </ProGate>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="flex flex-col gap-4">
        {head}
        <section className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-5">
          <h2 className="m-0 font-display text-[26px] font-black leading-tight">Find someone to <span className="text-route">climb with.</span></h2>
          <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5 text-sm leading-snug text-muted">
            <li>Climbers 18 and older who chose to be listed, near your gym.</li>
            <li>Matched on grades, gyms, schedule and how you like to climb.</li>
            <li>No chat with strangers: you send a request with a short intro line, and invites use fixed replies.</li>
            <li>You choose what each part of your profile shows, and can hide it any time.</li>
          </ul>
          <Button variant="primary" size="lg" onClick={() => navigate('/crew/me')}>{mine && mine.done.length ? (mine.adult ? 'Finish and list my profile' : 'Finish my profile') : 'Create my climber profile'}</Button>
          <p className="m-0 text-xs text-muted">Under 18? Find partners isn’t for you yet, but Crew with friends you know works the same.</p>
        </section>
      </div>
    );
  }

  const n = filterCount(filters);
  return (
    <div className="flex flex-col gap-4">
      {head}
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => setStatus(true)} className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-left text-[13px] font-semibold">
          <span aria-hidden="true" className={cx('h-2.5 w-2.5 shrink-0 rounded-full', mine.availability.status === 'not-looking' ? 'bg-muted' : 'bg-accent')} />
          <span className="truncate">{STATUSES.find((s) => s.id === mine.availability.status)?.label}</span>
        </button>
        <button type="button" onClick={() => setOpen(true)} aria-label={'Filters' + (n ? ', ' + n + ' on' : '')} className={cx('flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-bold', n ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface text-ink')}>
          <SlidersHorizontal size={16} aria-hidden="true" />Filters{n ? ' · ' + n : ''}
        </button>
      </div>
      <div className="flex items-center gap-2">
        <Segmented size="sm" label="Show" value={view} onChange={setView} options={[{ value: 'all', label: 'Near me' }, { value: 'saved', label: 'Saved' + (saved.length ? ' ' + saved.length : '') }]} />
        <select aria-label="Sort by" value={filters.sort} onChange={(e) => setFilters({ ...filters, sort: e.target.value as SortBy })} className="ml-auto min-h-10 rounded-full border border-line bg-surface px-3 text-[13px] font-semibold text-ink">
          {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </div>

      {rows.map(({ c, m }) => (
        <ClimberCard key={c.id} c={c} m={m} units={units} foot={(
          <div className="flex gap-2">
            <Button size="sm" variant="primary" className="flex-1" onClick={() => navigate('/crew/p/' + c.id)}>{c.relation === 'friend' ? 'In your crew' : c.relation === 'outgoing' ? 'Requested' : c.relation === 'incoming' ? 'Wants to connect' : 'View and connect'}</Button>
            <Button size="sm" aria-pressed={saved.includes(c.id)} aria-label={(saved.includes(c.id) ? 'Unsave ' : 'Save ') + (c.firstName ?? c.username)} onClick={() => { const on = !saved.includes(c.id); api.setSaved(c.id, on); setSaved(api.saved()); }}>
              <Bookmark size={16} aria-hidden="true" className={saved.includes(c.id) ? 'fill-current text-route' : ''} />
            </Button>
          </div>
        )} />
      ))}
      {!loading && rows.length === 0 && (
        <Empty title={view === 'saved' ? 'No saved climbers here' : list.length ? 'Nobody matches these filters' : 'Nobody listed near you yet'}
          body={view === 'saved' ? 'Tap the bookmark on a climber to keep them here (on this phone only).' : list.length ? 'Try fewer filters or a bigger distance.' : 'Find partners is new. Invite friends to Crew, or check back soon.'}
          action={n > 0 && view === 'all' ? <Button onClick={() => setFilters({ ...noFilters(), sort: filters.sort })}>Clear filters</Button> : undefined} />
      )}
      {loading && <div role="status" className="py-6 text-center text-sm text-muted">Loading climbers…</div>}
      {more && !loading && view === 'all' && <Button onClick={() => void load(page + 1)}>Show more climbers</Button>}
      <SafetyNote />

      <Sheet open={open} onClose={() => setOpen(false)} title="Filters" footer={(
        <div className="flex gap-2"><Button variant="ghost" onClick={() => setFilters({ ...noFilters(), sort: filters.sort })}>Clear</Button><Button variant="primary" className="flex-1" onClick={() => setOpen(false)}>Show {rows.length} climber{rows.length === 1 ? '' : 's'}</Button></div>
      )}>
        <FilterBody f={filters} set={setFilters} units={units} />
      </Sheet>
      <StatusSheet open={status} onClose={() => setStatus(false)} p={mine} onSave={async (next) => { await api.save(next); setMine(next); toast('Availability saved'); }} />
    </div>
  );
}

function FilterBody({ f, set, units }: { f: Filters; set: (f: Filters) => void; units: 'lb' | 'kg' }) {
  const L = ({ children }: { children: string }) => <span className="text-[13px] font-semibold text-muted">{children}</span>;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5"><L>Distance</L><Pick label="Distance" options={RADII.map((r) => ({ id: String(r), label: '≤ ' + radiusText(r, units) }))} value={f.maxKm != null ? String(f.maxKm) : undefined} onChange={(v) => set({ ...f, maxKm: v ? Number(v) : undefined })} /></div>
      <div className="flex flex-col gap-1.5"><L>City</L><input aria-label="City" className={inputCls} value={f.city ?? ''} maxLength={40} onChange={(e) => set({ ...f, city: e.target.value || undefined })} placeholder="Any city" /></div>
      <div className="flex flex-col gap-1.5"><L>Looking for</L><Pick label="Partner type" options={TYPES} value={f.type} onChange={(v) => set({ ...f, type: v })} /></div>
      <div className="flex flex-col gap-1.5"><L>Disciplines</L><Chips label="Disciplines" options={DISCIPLINES.map((d) => ({ id: d.id, label: d.short }))} value={f.disciplines} onChange={(v) => set({ ...f, disciplines: v })} /></div>
      <div className="flex flex-col gap-1.5"><L>Indoor or outdoor</L><Pick label="Indoor or outdoor" options={[{ id: 'indoor', label: 'Indoor' }, { id: 'outdoor', label: 'Outdoor' }]} value={f.where} onChange={(v) => set({ ...f, where: v })} /></div>
      <div className="flex flex-col gap-1.5"><L>Route grade (comfortable)</L><div className="grid grid-cols-2 gap-2"><GradeSelect t="route" label="Route grade from" value={f.routeLo} onChange={(v) => set({ ...f, routeLo: v })} /><GradeSelect t="route" label="Route grade to" value={f.routeHi} onChange={(v) => set({ ...f, routeHi: v })} /></div></div>
      <div className="flex flex-col gap-1.5"><L>Boulder grade (comfortable)</L><div className="grid grid-cols-2 gap-2"><GradeSelect t="boulder" label="Boulder grade from" value={f.boulderLo} onChange={(v) => set({ ...f, boulderLo: v })} /><GradeSelect t="boulder" label="Boulder grade to" value={f.boulderHi} onChange={(v) => set({ ...f, boulderHi: v })} /></div></div>
      <div className="flex flex-col gap-1.5"><L>Level</L><Chips label="Level" options={LEVELS} value={f.levels} onChange={(v) => set({ ...f, levels: v })} /></div>
      <div className="flex flex-col gap-1.5"><L>Climbing for at least</L><Pick label="Years climbing" options={[{ id: '1', label: '1 year' }, { id: '2', label: '2 years' }, { id: '5', label: '5 years' }, { id: '10', label: '10 years' }]} value={f.minYears != null ? String(f.minYears) : undefined} onChange={(v) => set({ ...f, minYears: v ? Number(v) : undefined })} /></div>
      <div className="flex flex-col gap-1.5"><L>Days</L><Chips label="Days" options={DAYS.map((d) => ({ id: d.id, label: d.short }))} value={f.days} onChange={(v) => set({ ...f, days: v })} /></div>
      <div className="flex flex-col gap-1.5"><L>Times</L><Chips label="Times" options={TIMES.filter((t) => t.id !== 'flexible')} value={f.times} onChange={(v) => set({ ...f, times: v })} /></div>
      <div className="flex flex-col gap-1.5"><L>How often</L><Chips label="How often" options={FREQUENCIES} value={f.frequency as typeof FREQUENCIES[number]['id'][]} onChange={(v) => set({ ...f, frequency: v })} /></div>
      <div className="flex flex-col gap-1.5"><L>Must have</L><Chips label="Must have" options={NEEDS} value={f.needs} onChange={(v) => set({ ...f, needs: v })} /></div>
      <p className="m-0 text-xs text-muted">Filters are saved on this phone. There are no filters for age or gender.</p>
    </div>
  );
}

/** Quick availability: change "looking now" and days without opening the whole profile. */
function StatusSheet({ open, onClose, p, onSave }: { open: boolean; onClose: () => void; p: PartnerProfile; onSave: (p: PartnerProfile) => Promise<void> }) {
  const [a, setA] = useState(p.availability);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setA(p.availability); }, [open, p.availability]);
  return (
    <Sheet open={open} onClose={onClose} title="Availability" footer={<Button variant="primary" className="w-full" disabled={busy} onClick={async () => { setBusy(true); try { await onSave({ ...p, availability: a }); onClose(); } finally { setBusy(false); } }}>Save</Button>}>
      <div className="flex flex-wrap gap-2">{STATUSES.map((s) => <Chip key={s.id} selected={a.status === s.id} onClick={() => setA({ ...a, status: s.id })}>{s.label}</Chip>)}</div>
      <Chips label="Days" options={DAYS.map((d) => ({ id: d.id, label: d.short }))} value={a.days} onChange={(v) => setA({ ...a, days: v })} />
      <Chips label="Times" options={TIMES} value={a.times} onChange={(v) => setA({ ...a, times: v })} />
      <p className="m-0 text-xs text-muted">“Not looking right now” keeps your profile but leaves you out of other climbers’ results.</p>
    </Sheet>
  );
}

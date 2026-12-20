// Find partners: listed climbers 18+ near me, ranked by how well we'd fit. Opt-in on both sides.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bookmark, SlidersHorizontal, UserRound } from 'lucide-react';
import { useCrew } from '../crew/CrewProvider';
import { DemoNote } from '../crew/ui';
import { Button, Empty, H1, Segmented, Sheet, cx, inputCls } from '../components/ui';
import { useToast } from '../components/Toast';
import { href, navigate } from '../lib/router';
import { useStore } from '../store/Store';
import { usePartners } from '../partners/api';
import { ProGate, usePro } from '../lib/pro';
import { filterCount, match, noFilters, passes, sortClimbers, type Filters, type SortBy } from '../partners/match';
import { AGE_BANDS, DAYS, DEFAULT_RADIUS_KM, GENDERS, RADII, TIMES, sanitizeProfile, type Climber, type PartnerProfile, type Want } from '../partners/model';
import { BandSelect, Chips, ClimberCard, CrewTabs, Pick, SafetyNote, markSeen, radiusText } from '../partners/ui';

const FILTERS_KEY = 'dynomark.partners.filters';
const readFilters = (): Filters => { try { return { ...noFilters(), ...JSON.parse(localStorage.getItem(FILTERS_KEY) ?? '{}') }; } catch { return noFilters(); } };
const SORTS: { value: SortBy; label: string }[] = [{ value: 'match', label: 'Best match' }, { value: 'distance', label: 'Closest' }, { value: 'gym', label: 'Same gym' }, { value: 'grades', label: 'Similar grades' }, { value: 'active', label: 'Recently active' }];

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
      setMine(m ? sanitizeProfile(m) : m);
    }).catch(() => setMine(null));
  }, [api, isPro]);

  const ready = isPro && !!mine && mine.adult && mine.listed;
  // The server returns everyone within the larger of the default distance and the distance filter; the filter narrows it here.
  const maxKm = Math.max(filters.maxKm ?? 0, DEFAULT_RADIUS_KM);
  const load = useCallback(async (pg: number) => {
    if (!api || !ready) return;
    setLoading(true);
    try {
      const r = await api.find({ near: mine!.near, maxKm: Math.round(Math.max(maxKm, 5)), page: pg });
      markSeen(r.climbers.map((c) => c.id));
      setList((l) => (pg === 0 ? r.climbers : [...l, ...r.climbers.filter((c) => !l.some((x) => x.id === c.id))]));
      setMore(r.more); setPage(pg);
    } catch (e) { toast(e instanceof Error ? e.message : "Couldn't load climbers."); }
    finally { setLoading(false); }
  }, [api, ready, mine, maxKm, toast]);
  useEffect(() => { void load(0); }, [load]);

  const rows = useMemo(() => {
    if (!mine) return [];
    const base = list.filter((c) => (view === 'saved' ? saved.includes(c.id) : true));
    const ok = base.filter((c) => passes(c, filters));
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
            <li>Finishing your profile lists you. You choose what each part shows, and can pause it any time.</li>
          </ul>
          <Button variant="primary" size="lg" onClick={() => navigate('/crew/me')}>{mine && mine.done.length ? 'Open my climber profile' : 'Create my climber profile'}</Button>
          <p className="m-0 text-xs text-muted">Under 18? Find partners isn’t for you yet, but Crew with friends you know works the same.</p>
        </section>
      </div>
    );
  }

  const n = filterCount(filters);
  return (
    <div className="flex flex-col gap-4">
      {head}
      <div className="contents duo:grid duo:grid-cols-(--duo-split) duo:items-start duo:gap-x-[41px]">
      <div className="contents duo:flex duo:min-w-0 duo:flex-col duo:gap-4">
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => setStatus(true)} className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-left text-[13px] font-semibold">
          <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-accent" />
          <span className="truncate">My availability{mine.availability.days.length ? ': ' + DAYS.filter((d) => mine.availability.days.includes(d.id)).map((d) => d.short).join(', ') : ''}</span>
        </button>
        <button type="button" onClick={() => setOpen(true)} aria-label={'Filters' + (n ? ', ' + n + ' on' : '')} className={cx('flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-bold', n ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface text-ink')}>
          <SlidersHorizontal size={16} aria-hidden="true" />Filters{n ? ' · ' + n : ''}
        </button>
      </div>
      <Button size="sm" variant="ghost" onClick={() => navigate('/crew/me')}>Edit my profile and preferences</Button>
      <div className="flex items-center gap-2">
        <Segmented size="sm" label="Show" value={view} onChange={setView} options={[{ value: 'all', label: 'Near me' }, { value: 'saved', label: 'Saved' + (saved.length ? ' ' + saved.length : '') }]} />
        <select aria-label="Sort by" value={filters.sort} onChange={(e) => setFilters({ ...filters, sort: e.target.value as SortBy })} className="ml-auto min-h-10 rounded-full border border-line bg-surface px-3 text-[13px] font-semibold text-ink">
          {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </div>
      </div>

      <div className="contents duo:flex duo:min-w-0 duo:flex-col duo:gap-4">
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
      </div>
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} title="Filters" footer={(
        <div className="flex gap-2"><Button variant="ghost" onClick={() => setFilters({ ...noFilters(), sort: filters.sort })}>Clear</Button><Button variant="primary" className="flex-1" onClick={() => setOpen(false)}>Show {rows.length} climber{rows.length === 1 ? '' : 's'}</Button></div>
      )}>
        <FilterBody f={filters} set={setFilters} units={units} want={mine.want ?? { genders: [], ages: [] }} setWant={(want) => { const next = { ...mine, want }; setMine(next); void api.save(next).catch(() => toast("Couldn't save. Try again.")); }} gyms={mine ? [mine.gyms.primary, ...mine.gyms.secondary].filter((g): g is NonNullable<typeof g> => !!g) : []} />
      </Sheet>
      <StatusSheet open={status} onClose={() => setStatus(false)} p={mine} onSave={async (next) => { await api.save(next); setMine(next); toast('Availability saved'); }} />
    </div>
  );
}

function FilterBody({ f, set, units, gyms, want, setWant }: { f: Filters; set: (f: Filters) => void; units: 'lb' | 'kg'; gyms: { id: string; name: string }[]; want: Want; setWant: (w: Want) => void }) {
  const L = ({ children }: { children: string }) => <span className="text-[13px] font-semibold text-muted">{children}</span>;
  return (
    <div className="flex flex-col gap-4">
      {gyms.length > 0 && <div className="flex flex-col gap-1.5"><L>Home gym</L><Pick label="Home gym" options={gyms.map((g) => ({ id: g.id, label: g.name }))} value={f.gymId} onChange={(v) => set({ ...f, gymId: v })} /></div>}
      <div className="flex flex-col gap-1.5"><L>Partner: male or female</L><Chips label="Partner gender" options={GENDERS} value={want.genders} onChange={(v) => setWant({ ...want, genders: v })} /></div>
      <div className="flex flex-col gap-1.5"><L>Partner age</L><Chips label="Partner age" options={AGE_BANDS} value={want.ages} onChange={(v) => setWant({ ...want, ages: v })} /></div>
      <div className="flex flex-col gap-1.5"><L>Distance</L><Pick label="Distance" options={RADII.map((r) => ({ id: String(r), label: '≤ ' + radiusText(r, units) }))} value={f.maxKm != null ? String(f.maxKm) : undefined} onChange={(v) => set({ ...f, maxKm: v ? Number(v) : undefined })} /></div>
      <div className="flex flex-col gap-1.5"><L>City</L><input aria-label="City" className={inputCls} value={f.city ?? ''} maxLength={40} onChange={(e) => set({ ...f, city: e.target.value || undefined })} placeholder="Any city" /></div>
      {(['route', 'boulder'] as const).map((t) => {
        const lo = t === 'route' ? 'routeLo' : 'boulderLo', hi = t === 'route' ? 'routeHi' : 'boulderHi';
        const title = 'Typical gym grades, ' + (t === 'route' ? 'routes' : 'bouldering');
        return (
          <div key={t} className="flex flex-col gap-1.5"><L>{title}</L>
            <div className="grid grid-cols-2 gap-2"><BandSelect t={t} end="lo" label={title + ' from'} value={f[lo]} onChange={(v) => set({ ...f, [lo]: v })} /><BandSelect t={t} end="hi" label={title + ' to'} value={f[hi]} onChange={(v) => set({ ...f, [hi]: v })} /></div>
          </div>
        );
      })}
      <div className="flex flex-col gap-1.5"><L>Days</L><Chips label="Days" options={DAYS.map((d) => ({ id: d.id, label: d.short }))} value={f.days} onChange={(v) => set({ ...f, days: v })} /></div>
      <div className="flex flex-col gap-1.5"><L>Times</L><Chips label="Times" options={TIMES.filter((t) => t.id !== 'flexible')} value={f.times} onChange={(v) => set({ ...f, times: v })} /></div>
      <div className="flex flex-col gap-1.5"><L>Weekend times (Sat, Sun)</L><Chips label="Weekend times" options={TIMES.filter((t) => t.id !== 'flexible')} value={f.weekend} onChange={(v) => set({ ...f, weekend: v })} /></div>
      <p className="m-0 text-xs text-muted">Filters are saved on this phone. Partner gender and age are saved to your profile and work both ways.</p>
    </div>
  );
}

/** Quick availability: change days and times without opening the whole profile. */
function StatusSheet({ open, onClose, p, onSave }: { open: boolean; onClose: () => void; p: PartnerProfile; onSave: (p: PartnerProfile) => Promise<void> }) {
  const [a, setA] = useState(p.availability);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setA(p.availability); }, [open, p.availability]);
  return (
    <Sheet open={open} onClose={onClose} title="Availability" footer={<Button variant="primary" className="w-full" disabled={busy} onClick={async () => { setBusy(true); try { await onSave({ ...p, availability: a }); onClose(); } finally { setBusy(false); } }}>Save</Button>}>
      <Chips label="Days" options={DAYS.map((d) => ({ id: d.id, label: d.short }))} value={a.days} onChange={(v) => setA({ ...a, days: v })} />
      <span className="text-[13px] font-semibold text-muted">Weekday times</span>
      <Chips label="Weekday times" options={TIMES} value={a.times} onChange={(v) => setA({ ...a, times: v })} />
      <span className="text-[13px] font-semibold text-muted">Weekend times</span>
      <Chips label="Weekend times" options={TIMES} value={a.weekend ?? []} onChange={(v) => setA({ ...a, weekend: v })} />
      <p className="m-0 text-xs text-muted">To leave Find for a while, pause your listing in your climber profile.</p>
    </Sheet>
  );
}

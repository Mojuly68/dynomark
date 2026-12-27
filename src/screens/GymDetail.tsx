import { CHALLENGES_OUT } from '../lib/metres';
import { GymReset } from '../components/GymReset';
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BadgeCheck, ExternalLink, House, MapPin, Navigation, Star, Trash2 } from 'lucide-react';
import { Bar as RBar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartTip } from '../components/charts';
import { FONT_MONO } from '../lib/fonts';
import { usePalette } from '../lib/theme';
import { countryName, gymDetails, placeLine, useDirectory } from '../lib/gymdir';
import { snapshot } from '../components/GymFinder';
import { monthly, monthsFor, useGymRange } from './GymStats';
import { gymDisciplines, useStore } from '../store/Store';
import { useToast } from '../components/Toast';
import { Bar, Button, Card, Chip, Empty, H2, IconButton, Segmented, Stat, cx, inputCls } from '../components/ui';
import { DISCIPLINE_LABEL } from '../data/gyms';
import { filterRange, gymStats, pct } from '../lib/stats';
import { gradeAvgLabel, gradeLabel } from '../lib/grades';
import { fmtDayYear } from '../lib/dates';
import { deleteCustomGym, rememberGym, setCurrentGym, setDefaultGym, setGymOverride, toggleFavorite } from '../store/actions';
import { href, navigate } from '../lib/router';
import type { Discipline } from '../types';
import { ProBadge, usePro, useUpsell } from '../lib/pro';
import { gymRequestLink } from '../lib/support';

const FACILITY: Record<string, string> = { moonboard: 'MoonBoard', kilter: 'Kilter Board', tension: 'Tension Board', spray: 'Spray wall', hangboard: 'Hangboard', campus: 'Campus board', training: 'Training area', fitness: 'Fitness equipment', sauna: 'Sauna' };
/** Opens the phone's maps app. A town-level position isn't used: the name and place are searched instead. */
function directions(g: { name: string; address?: string; city: string; country?: string; lat?: number; lng?: number; approx?: boolean }) {
  const exact = g.lat != null && !g.approx;
  const q = exact ? g.lat + ',' + g.lng : [g.name, g.address, g.city, g.country ? countryName(g.country) : ''].filter(Boolean).join(', ');
  return /iPhone|iPad|Macintosh/.test(navigator.userAgent) ? 'https://maps.apple.com/?q=' + encodeURIComponent(exact ? g.name : q) + (exact ? '&ll=' + q : '') : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
}

export function GymDetail({ id }: { id: string }) {
  const { data, update, gymById, override } = useStore();
  const { isPro } = usePro();
  const upsell = useUpsell();
  const toast = useToast();
  const g = gymById(id);
  const o = override(id);
  const dir = useDirectory();
  const p = usePalette();
  const { range, control } = useGymRange(true);
  const [chart, setChart] = useState<'boulder' | 'route'>('boulder');
  // Opened from a link: bring the directory's facts into the saved copy.
  useEffect(() => {
    const d = dir?.byId.get(id);
    if (!dir || !d || g?.custom || g?.listed) return;
    let alive = true;
    void gymDetails(d, dir).then((x) => { if (alive) update((y) => rememberGym(y, snapshot(d, x, g))); });
    return () => { alive = false; };
  }, [dir, id]); // eslint-disable-line react-hooks/exhaustive-deps
  const all = useMemo(() => ({ climbs: data.climbs.filter((c) => c.gymId === id), sessions: data.sessions.filter((s) => s.gymId === id) }), [id, data.climbs, data.sessions]);
  const stats = useMemo(() => gymStats(id, filterRange(all.climbs, range), filterRange(all.sessions, range)), [id, all, range]);
  const months = useMemo(() => monthly(all.climbs, all.sessions, chart, monthsFor(range)), [all, chart, range]);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState(o.gradeNote ?? '');
  if (!g && (dir === undefined || dir?.byId.has(id))) return <div role="status" className="py-16 text-center text-sm text-muted">Loading…</div>;
  if (!g) return <Empty title="Gym not found" action={<Button onClick={() => navigate('/gyms')}>All gyms</Button>} />;
  const dsc = gymDisciplines(g, o);
  const isFav = data.settings.favorites.includes(id);
  const current = data.settings.currentGymId === id;
  const t = stats.totals;
  const axis = { stroke: p.muted, fontSize: 11, fontFamily: FONT_MONO };
  const maxG = Math.max(1, ...stats.topGrades.map((x) => x.n));
  const toggleDisc = (d: Discipline) => {
    const cur = (o.disciplines ?? g.disciplines ?? []) as Discipline[];
    update((x) => setGymOverride(x, id, { disciplines: cur.includes(d) ? cur.filter((v) => v !== d) : [...cur, d] }));
  };

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-start gap-3">
        <IconButton label="Back to gyms" onClick={() => navigate('/gyms')}><ArrowLeft size={20} aria-hidden="true" /></IconButton>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[13px] text-muted">{[g.outdoor ? 'Outdoors, added by you' : g.brand === 'Custom' ? 'Added by you' : g.brand === 'Independent' ? '' : g.brand, placeLine({ ...g, country: g.country ?? 'US' }, 'US')].filter(Boolean).join(' · ')}</span>
          <h1 className="m-0 font-display text-[28px] font-extrabold leading-tight tracking-tight">{g.name}</h1>
        </div>
        <IconButton label={isFav ? 'Remove from My Gyms' : 'Add to My Gyms'} aria-pressed={isFav} onClick={() => update((d) => toggleFavorite(d, id))}>
          <Star size={20} className={isFav ? 'text-[#E0A800]' : 'text-muted'} fill={isFav ? '#FFC94A' : 'none'} aria-hidden="true" />
        </IconButton>
      </header>

      <div className="flex flex-wrap gap-2">
        <Button variant={current ? 'secondary' : 'primary'} disabled={current} onClick={() => { update((d) => setCurrentGym(d, id)); toast('Climbing at ' + g.name); }}><MapPin size={18} aria-hidden="true" />{g.outdoor ? (current ? 'Climbing here' : 'Climbing here now') : current ? 'Current gym' : 'Set as current gym'}</Button>
        <Button variant="ghost" onClick={() => { update((d) => setDefaultGym(d, data.settings.defaultGymId === id ? undefined : id)); toast(data.settings.defaultGymId === id ? 'No default gym now' : g.name + ' is your default gym'); }}><House size={18} aria-hidden="true" className={data.settings.defaultGymId === id ? 'text-route' : ''} />{data.settings.defaultGymId === id ? 'Default gym' : 'Make default'}</Button>
        {(g.address || g.lat != null) && <a href={directions(g)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line px-4 text-[15px] font-semibold text-ink no-underline"><Navigation size={18} aria-hidden="true" />Directions</a>}
        <Button variant="ghost" onClick={() => navigate('/compare?a=' + id)}>Compare</Button>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Card className="flex flex-col gap-3">
          <H2 right={<button onClick={() => setEditing(!editing)} className="text-[13px] font-semibold text-route">{editing ? 'Done' : 'Edit details'}</button>}>About</H2>
          {g.description && <p className="m-0 text-sm">{g.description}</p>}
          <dl className="m-0 grid grid-cols-[90px_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm [overflow-wrap:anywhere]">
            <dt className="text-muted">Address</dt><dd className="m-0">{[g.address, g.postal && !g.address?.includes(g.postal) ? g.postal : '', !g.city || g.near || g.address?.includes(g.city) ? '' : g.city, g.country ? countryName(g.country) : ''].filter(Boolean).join(', ') || <span className="text-muted">Not listed</span>}</dd>
            <dt className="text-muted">Listing</dt><dd className="m-0">{g.outdoor ? 'Outdoors, added by you. Only on this phone.' : g.custom ? 'Added by you, not confirmed' : g.listed === 'osm' ? 'From OpenStreetMap, not confirmed yet' : 'On the operator’s website' + (g.verified ? ', ' + fmtDayYear(g.verified + 'T12:00:00') : '')}{!g.custom && g.listed !== 'osm' && <BadgeCheck size={15} className="ml-1 inline align-[-2px] text-route" aria-hidden="true" />}{g.approx ? '. Map position is the town’s.' : ''}</dd>
            <dt className="text-muted">Website</dt><dd className="m-0">{g.website ? <a href={g.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-route">{g.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}<ExternalLink size={13} aria-hidden="true" /></a> : '—'}</dd>
            <dt className="text-muted">Climbing</dt>
            <dd className="m-0 flex flex-wrap gap-1">
              {dsc.list.length ? dsc.list.map((d) => <span key={d} className="rounded-md bg-surface-2 px-2 py-0.5 text-xs font-semibold">{DISCIPLINE_LABEL[d]}</span>) : <span className="text-boulder">Not listed. Add what you know.</span>}
              {dsc.source && <span className={cx('rounded-md px-2 py-0.5 text-xs font-semibold', dsc.source === 'user' ? 'bg-blue/15 text-blue' : 'bg-accent/15 text-route')}>{dsc.source === 'user' ? 'Set by you' : '✓ From gym site'}</span>}
            </dd>
            {(g.facilities?.length ?? 0) > 0 && (<><dt className="text-muted">Facilities</dt><dd className="m-0">{g.facilities!.map((x) => FACILITY[x] ?? x).join(' · ')}</dd></>)}
            {g.amenities.length > 0 && (<><dt className="text-muted">Amenities</dt><dd className="m-0 text-muted">{g.amenities.join(' · ')}</dd></>)}
          </dl>
          {g.custom && !g.outdoor && <a href={gymRequestLink({ name: g.name, city: g.city, region: g.region || g.state, cc: g.country, address: g.address, website: g.website })} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center text-[13px] font-semibold text-route underline">Email us this gym to add to the list</a>}
          {g.custom && editing && all.sessions.length === 0 && <Button size="sm" variant="danger" onClick={() => { update((d) => deleteCustomGym(d, id)); toast('Deleted ' + g.name); navigate('/gyms'); }}><Trash2 size={15} aria-hidden="true" />{g.outdoor ? 'Delete this place' : 'Delete this gym'}</Button>}
          {editing && (
            <div className="anim-fade flex flex-col gap-3 rounded-2xl border border-line bg-bg p-3.5">
              <span className="text-[13px] text-muted">What can you climb here? Your edits stay on your account and override the listing.</span>
              <div className="flex flex-wrap gap-2">{(Object.keys(DISCIPLINE_LABEL) as Discipline[]).map((d) => <Chip key={d} selected={dsc.list.includes(d)} onClick={() => toggleDisc(d)}>{DISCIPLINE_LABEL[d]}</Chip>)}</div>
              {o.disciplines && g.disciplines && <Button size="sm" variant="ghost" onClick={() => update((x) => setGymOverride(x, id, { disciplines: undefined }))}>Use the gym site’s list again</Button>}
            </div>
          )}
          <GymReset gymId={id} />
          {CHALLENGES_OUT && <label className="flex items-center justify-between gap-3 border-t border-line pt-3 text-sm"><span className="flex flex-col"><b className="font-semibold">Route wall height</b><span className="text-xs text-muted">For Crew challenges. 12 m if you leave it empty.</span></span><span className="flex items-center gap-2"><input aria-label="Route wall height in metres" inputMode="numeric" className={cx(inputCls, '!w-20 text-center')} defaultValue={o.wallM ?? ''} placeholder="12" onBlur={(e) => { const v = parseInt(e.target.value, 10); update((x) => setGymOverride(x, id, { wallM: v >= 4 && v <= 40 ? v : undefined })); if (!(v >= 4 && v <= 40)) e.target.value = ''; }} />m</span></label>}
          <div className="flex flex-col gap-2 border-t border-line pt-3">
            <span className="flex items-center gap-1.5 text-sm font-semibold">Grading at this gym{!isPro && <ProBadge />}</span>
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex-1 text-xs text-muted">Grades feel {o.gradeAdjust ? (o.gradeAdjust > 0 ? 'hard' : 'soft') + ' here. Comparisons can shift them by ' + (o.gradeAdjust > 0 ? '+' : '') + o.gradeAdjust + '.' : 'on grade. Set an adjustment if they don’t.'}</span>
              <Segmented size="sm" label="Grade adjustment" value={String(o.gradeAdjust ?? 0)} onChange={(v) => (isPro ? update((x) => setGymOverride(x, id, { gradeAdjust: Number(v) })) : upsell({ title: 'Grade adjustments are part of Pro', body: 'Mark a gym’s grades as soft or hard, and gym comparisons line your numbers up fairly.' }))} options={[{ value: '-1', label: '−1 soft' }, { value: '0', label: '±0' }, { value: '1', label: '+1 hard' }]} />
            </div>
            <label className="flex flex-col gap-1.5 text-[13px] text-muted">Grading notes
              <textarea rows={2} className={cx(inputCls, 'resize-none')} value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => update((x) => setGymOverride(x, id, { gradeNote: note.trim() || undefined }))} placeholder="e.g. Cave problems run hard, slabs soft" />
            </label>
          </div>
        </Card>

        <div className="flex flex-col gap-4">
          {all.sessions.length > 0 && <div className="no-scrollbar -mx-5 overflow-x-auto px-5 lg:mx-0 lg:px-0">{control}</div>}
          {all.sessions.length > 0 && stats.visits === 0 ? <Empty title="No sessions here in this range" body={'You have ' + all.sessions.length + ' in total. Pick a longer range.'} /> : stats.visits === 0 ? (
            <Empty title="No climbs here yet" body="Your stats at this gym appear after your first session." action={<Button variant="primary" onClick={() => { update((d) => setCurrentGym(d, id)); navigate('/log'); }}>Log a climb here</Button>} />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat label="Sessions" value={stats.visits} sub={stats.lastVisit ? 'Last ' + fmtDayYear(stats.lastVisit) : ''} />
                <Stat label="Climbs" value={t.climbs} sub={t.sends + ' sends'} />
                <Stat label="Hardest boulder" value={gradeLabel('boulder', t.topBoulder)} tone="boulder" sub={'Avg ' + gradeAvgLabel('boulder', t.avgBoulder)} />
                <Stat label="Hardest route" value={gradeLabel('route', t.topRoute)} tone="route" sub={'Avg ' + gradeAvgLabel('route', t.avgRoute)} />
                <Stat label="Flash rate" value={pct(t.flashRate)} />
                <Stat label="On-sight rate" value={pct(t.onsightRate)} />
                <Stat label="Attempts" value={t.attempts} />
                <Stat label="Attempts / send" value={t.attemptsPerSend == null ? '—' : t.attemptsPerSend.toFixed(1)} />
                <Stat label="Best session" value={stats.best ? stats.best.sends + ' sends' : '—'} sub={stats.best ? fmtDayYear(stats.best.session.startedAt) : ''} />
              </div>
              <Card className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="m-0 font-display text-[17px] font-extrabold">Progress here</h2><Segmented size="sm" label="Climbing type" value={chart} onChange={setChart} options={[{ value: 'route', label: 'Routes' }, { value: 'boulder', label: 'Boulders' }]} /></div>
                <div className="h-[170px]" role="img" aria-label="Best send each month at this gym"><ResponsiveContainer width="100%" height="100%"><LineChart data={months} margin={{ top: 8, right: 6, bottom: 0, left: -6 }}><CartesianGrid stroke={p.grid} vertical={false} /><XAxis dataKey="label" tick={axis} tickLine={false} axisLine={{ stroke: p.grid }} minTickGap={16} /><YAxis tick={axis} tickLine={false} axisLine={false} width={46} allowDecimals={false} domain={['dataMin - 1', 'dataMax + 1']} tickFormatter={(v) => (v < 0 ? '' : gradeLabel(chart, v))} /><Tooltip content={(tp: any) => <ChartTip {...tp} rows={(d: any) => [{ name: 'Best send', value: d.top == null ? '—' : gradeLabel(chart, d.top), color: chart === 'boulder' ? p.boulder : p.route }]} />} /><Line dataKey="top" stroke={chart === 'boulder' ? p.boulder : p.route} strokeWidth={3} dot={{ r: 3 }} connectNulls isAnimationActive={false} /></LineChart></ResponsiveContainer></div>
                <h3 className="m-0 text-sm font-semibold">Sessions per month</h3>
                <div className="h-[130px]" role="img" aria-label="Sessions per month at this gym"><ResponsiveContainer width="100%" height="100%"><BarChart data={months} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}><CartesianGrid stroke={p.grid} vertical={false} /><XAxis dataKey="label" tick={axis} tickLine={false} axisLine={{ stroke: p.grid }} minTickGap={14} /><YAxis tick={axis} tickLine={false} axisLine={false} allowDecimals={false} /><RBar dataKey="sessions" fill={p.route} radius={[4, 4, 0, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></div>
              </Card>
              <Card className="flex flex-col gap-2.5">
                <H2>Most climbed grades</H2>
                {stats.topGrades.map((x) => (
                  <div key={x.type + x.grade} className="flex items-center gap-3">
                    <span className="w-14 font-mono text-[13px] font-bold">{x.grade}</span>
                    <Bar value={(x.n / maxG) * 100} tone={x.type} className="h-2.5 flex-1" />
                    <span className="w-8 text-right font-mono text-xs text-muted">{x.n}</span>
                  </div>
                ))}
              </Card>
              <Card className="flex flex-col gap-1">
                <H2>Recent sessions here</H2>
                {stats.recent.map((r) => (
                  <a key={r.session.id} href={href('/session/' + r.session.id)} className="flex min-h-12 items-center gap-3 border-t border-surface-2 pt-2 text-ink no-underline first:border-0">
                    <span className="flex flex-1 flex-col"><span className="text-sm font-semibold">{fmtDayYear(r.session.startedAt)}</span><span className="text-xs text-muted">{r.climbs} climbs · {r.sends} sends</span></span>
                    {r.topB != null && <b className="font-display text-boulder">{gradeLabel('boulder', r.topB)}</b>}
                    {r.topR != null && <b className="font-display text-route">{gradeLabel('route', r.topR)}</b>}
                  </a>
                ))}
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

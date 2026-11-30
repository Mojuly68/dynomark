import { useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Bar as RBar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useStore } from '../store/Store';
import { ChartTip } from '../components/charts';
import { Bar, Card, Chip, Empty, H1, H2, IconButton, Segmented, cx } from '../components/ui';
import { filterRange, gymStats, pct, type Range } from '../lib/stats';
import { gradeAvgLabel, gradeLabel, isSend } from '../lib/grades';
import { monthKey, monthShort } from '../lib/dates';
import { usePalette } from '../lib/theme';
import { href, navigate } from '../lib/router';
import { LockLabel, usePro, useUpsell } from '../lib/pro';
import { FONT_MONO } from '../lib/fonts';
import type { Climb, ClimbType, Session } from '../types';

export const GYM_RANGES: { v: Range; l: string }[] = [{ v: '30d', l: '30D' }, { v: '3m', l: '90D' }, { v: '6m', l: '6M' }, { v: '1y', l: '1Y' }, { v: 'all', l: 'All' }];
const COLORS = ['#C6F432', '#FF8A3D', '#8CC8FF', '#FF9FCB', '#C4B2FF'];

/** Month by month: sessions, sends and best send of one type. */
export function monthly(climbs: Climb[], sessions: Session[], type: ClimbType, months = 12) {
  const now = new Date(), rows: { key: string; label: string; sessions: number; sends: number; top: number | null }[] = [];
  for (let i = months - 1; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); rows.push({ key: monthKey(d), label: monthShort(d.getMonth()), sessions: 0, sends: 0, top: null }); }
  const by = new Map(rows.map((r) => [r.key, r]));
  sessions.forEach((s) => { const r = by.get(monthKey(s.startedAt)); if (r) r.sessions++; });
  climbs.forEach((c) => { const r = by.get(monthKey(c.at)); if (!r || !isSend(c.outcome)) return; r.sends++; if (c.type === type && c.gradeIdx != null && (r.top == null || c.gradeIdx > r.top)) r.top = c.gradeIdx; });
  return rows;
}
export const monthsFor = (r: Range) => (r === '30d' ? 3 : r === '3m' ? 4 : r === '6m' ? 6 : r === '1y' ? 12 : 24);

/** `free`: every range open to everyone (one gym's own page always showed all-time numbers). */
export function useGymRange(free = false) {
  const pro = usePro();
  const isPro = free || pro.isPro;
  const upsell = useUpsell();
  const [sel, setSel] = useState<Range>(free ? 'all' : '30d');
  const range: Range = isPro ? sel : '30d';
  const pick = (v: Range) => (isPro || v === '30d' ? setSel(v) : upsell({ title: 'See your gyms over a longer time with Pro', body: 'Free shows your last 30 days. Pro adds 90 days to all time, with progress at every gym.' }));
  return { range, control: <Segmented label="Time range" size="sm" value={range} onChange={pick} options={GYM_RANGES.map((r) => ({ value: r.v, label: <LockLabel locked={!isPro && r.v !== '30d'}>{r.l}</LockLabel> }))} /> };
}

export function GymStats() {
  const { data, gymById } = useStore();
  const p = usePalette();
  const { range, control } = useGymRange();
  const [type, setType] = useState<ClimbType>('boulder');
  const [metric, setMetric] = useState<'sends' | 'sessions' | 'attempts'>('sends');
  const climbs = useMemo(() => filterRange(data.climbs, range), [data.climbs, range]);
  const sessions = useMemo(() => filterRange(data.sessions, range).filter((s) => data.climbs.some((c) => c.sessionId === s.id)), [data.sessions, data.climbs, range]);
  const rows = useMemo(() => Array.from(new Set(sessions.map((s) => s.gymId))).map((id) => ({ id, name: gymById(id)?.name ?? 'Gym', st: gymStats(id, climbs, sessions) })).sort((a, b) => b.st.visits - a.st.visits), [climbs, sessions, gymById]);
  const all = useMemo(() => gymStats('', climbs.map((c) => ({ ...c, gymId: '' })), sessions.map((s) => ({ ...s, gymId: '' }))), [climbs, sessions]);
  const [off, setOff] = useState<Set<string>>(new Set());
  const charted = rows.slice(0, 5);
  const n = monthsFor(range);
  const lines = useMemo(() => {
    const per = charted.map((r) => ({ id: r.id, m: monthly(data.climbs.filter((c) => c.gymId === r.id), data.sessions.filter((s) => s.gymId === r.id), type, n) }));
    return (per[0]?.m ?? []).map((m, i) => ({ label: m.label, ...Object.fromEntries(per.map((x) => ['g' + x.id, x.m[i].top])) }));
  }, [charted, data.climbs, data.sessions, type, n]);
  const freq = useMemo(() => monthly(data.climbs, data.sessions, type, n), [data.climbs, data.sessions, type, n]);
  const val = (r: (typeof rows)[number]) => (metric === 'sends' ? r.st.totals.sends : metric === 'sessions' ? r.st.visits : r.st.totals.attempts);
  const max = Math.max(1, ...rows.map(val));
  const axis = { stroke: p.muted, fontSize: 11, fontFamily: FONT_MONO };

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center gap-3"><IconButton label="Back to gyms" onClick={() => navigate('/gyms')}><ArrowLeft size={20} aria-hidden="true" /></IconButton><H1>Gym stats</H1></header>
      <div className="no-scrollbar -mx-5 overflow-x-auto px-5">{control}</div>
      {rows.length === 0 ? <Empty title="No sessions in this range" body="Log a session at any gym and it shows up here." /> : (
        <>
          <div className="grid grid-cols-3 gap-2">
            {[[String(rows.length), rows.length === 1 ? 'gym' : 'gyms'], [String(all.visits), 'sessions'], [String(all.totals.sends), 'sends'], [gradeLabel('boulder', all.totals.topBoulder), 'top boulder'], [gradeLabel('route', all.totals.topRoute), 'top route'], [pct(all.totals.flashRate), 'flash rate']].map(([v, l]) => <span key={l} className="flex flex-col rounded-2xl border border-line bg-surface p-3"><b className="font-display text-2xl font-black">{v}</b><span className="text-xs text-muted">{l}</span></span>)}
          </div>
          <Card className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="m-0 font-display text-[17px] font-extrabold">By gym</h2><Segmented size="sm" label="Measure" value={metric} onChange={setMetric} options={[{ value: 'sends', label: 'Sends' }, { value: 'sessions', label: 'Sessions' }, { value: 'attempts', label: 'Attempts' }]} /></div>
            {rows.map((r) => (
              <a key={r.id} href={href('/gyms/' + r.id)} className="flex flex-col gap-1 text-ink no-underline">
                <span className="flex items-baseline gap-2"><b className="min-w-0 flex-1 truncate text-sm">{r.name}</b><span className="font-mono text-sm font-bold">{val(r)}</span></span>
                <Bar value={(val(r) / max) * 100} className="h-2.5" />
                <span className="text-xs text-muted">{[r.st.visits + (r.st.visits === 1 ? ' session' : ' sessions'), r.st.totals.topBoulder != null && 'top ' + gradeLabel('boulder', r.st.totals.topBoulder), r.st.totals.avgBoulder != null && 'avg ' + gradeAvgLabel('boulder', r.st.totals.avgBoulder), r.st.totals.topRoute != null && 'route ' + gradeLabel('route', r.st.totals.topRoute), r.st.totals.flashRate != null && pct(r.st.totals.flashRate) + ' flash'].filter(Boolean).join(' · ')}</span>
              </a>
            ))}
          </Card>
          <Card className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="m-0 font-display text-[17px] font-extrabold">Best send by gym</h2><Segmented size="sm" label="Climbing type" value={type} onChange={setType} options={[{ value: 'route', label: 'Routes' }, { value: 'boulder', label: 'Boulders' }]} /></div>
            <div className="flex flex-wrap gap-1.5">{charted.map((r, i) => <Chip key={r.id} selected={!off.has(r.id)} onClick={() => setOff((s) => { const x = new Set(s); if (x.has(r.id)) x.delete(r.id); else x.add(r.id); return x; })}><span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[i] }} aria-hidden="true" />{r.name}</Chip>)}</div>
            <div className="h-[230px]" role="img" aria-label="Best send each month at each gym">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={lines} margin={{ top: 8, right: 6, bottom: 0, left: -6 }}>
                  <CartesianGrid stroke={p.grid} vertical={false} />
                  <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={{ stroke: p.grid }} minTickGap={18} />
                  <YAxis tick={axis} tickLine={false} axisLine={false} width={46} allowDecimals={false} domain={['dataMin - 1', 'dataMax + 1']} tickFormatter={(v) => (v < 0 ? '' : gradeLabel(type, v))} />
                  <Tooltip content={(tp: any) => <ChartTip {...tp} rows={(d: any) => charted.map((r, i) => ({ name: r.name, value: d['g' + r.id] == null ? '—' : gradeLabel(type, d['g' + r.id]), color: COLORS[i] }))} />} />
                  {charted.map((r, i) => !off.has(r.id) && <Line key={r.id} dataKey={'g' + r.id} stroke={COLORS[i]} strokeWidth={3} dot={{ r: 3 }} connectNulls isAnimationActive={false} />)}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card className="flex flex-col gap-3">
            <H2 right={<span className="text-xs text-muted">all gyms</span>}>Sessions per month</H2>
            <div className="h-[170px]" role="img" aria-label="Sessions per month">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={freq} margin={{ top: 8, right: 4, bottom: 0, left: -24 }}>
                  <CartesianGrid stroke={p.grid} vertical={false} />
                  <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={{ stroke: p.grid }} minTickGap={14} />
                  <YAxis tick={axis} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip cursor={{ fill: p.grid, opacity: 0.4 }} content={(tp: any) => <ChartTip {...tp} rows={(d: any) => [{ name: 'Sessions', value: String(d.sessions), color: p.route }, { name: 'Sends', value: String(d.sends), color: p.boulder }]} />} />
                  <RBar dataKey="sessions" fill={p.route} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <a href={href('/compare')} className={cx('flex min-h-12 items-center justify-center rounded-2xl border border-line text-sm font-semibold text-route no-underline')}>Compare two gyms side by side</a>
        </>
      )}
    </div>
  );
}

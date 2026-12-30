import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowUp, Check, ChevronDown, ChevronRight, Gauge, Pencil, Plus, Timer, Trash2, X } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useStore } from '../store/Store';
import { useToast } from '../components/Toast';
import { useNow } from '../components/Layout';
import { ChartTip } from '../components/charts';
import { Button, Card, DemoBadge, Empty, H1, H2, IconButton, Segmented, Sheet, cx, inputCls } from '../components/ui';
import { EntryEditor, ExerciseInfoSheet, ExercisePicker, setSummary } from '../components/WorkoutParts';
import { ExerciseThumb } from '../components/ExerciseArt';
import { blankSets, deleteRoutine, deleteTraining, discardTraining, finishTraining, replaceTraining, saveRoutine, startTraining, uid, updateRoutine, updateTraining } from '../store/actions';
import { climbingWeekly, pearson, trainingWeekly } from '../lib/stats';
import { fmtClock, fmtDay, fmtDayYear, fmtDuration, toLocalInput } from '../lib/dates';
import { gradeLabel } from '../lib/grades';
import { usePalette } from '../lib/theme';
import { LoadCalculator } from '../components/LoadCalculator';
import { isHang, pctBodyWeight, toKg } from '../lib/load';
import { haptic } from '../lib/native';
import { liveRest } from '../lib/live';
import { href } from '../lib/router';
import type { Exercise, Routine, TrainingEntry, TrainingSession } from '../types';
import { LockLabel, usePro, useUpsell } from '../lib/pro';

export function Training() {
  const { data } = useStore();
  const active = data.activeTrainingId ? data.training.find((t) => t.id === data.activeTrainingId) : undefined;
  const [editId, setEditId] = useState<string | null>(null);
  const editing = editId ? data.training.find((t) => t.id === editId) : undefined;
  useEffect(() => { window.scrollTo(0, 0); }, [editId, active?.id]);
  if (active) return <Workout t={active} />;
  if (editing) return <EditWorkout key={editing.id} t={editing} onClose={() => setEditId(null)} />;
  return <Overview onEdit={setEditId} />;
}

function Overview({ onEdit }: { onEdit: (id: string) => void }) {
  const { data, update, replace } = useStore();
  const toast = useToast();
  const p = usePalette();
  const unit = data.settings.units;
  const exById = useMemo(() => new Map(data.exercises.map((e) => [e.id, e])), [data.exercises]);
  const done = data.training.filter((t) => t.endedAt).slice().sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const [openId, setOpenId] = useState<string | null>(null);
  const [routine, setRoutine] = useState<Routine | null>(null); // id '' = new
  const [info, setInfo] = useState<Exercise | null>(null);
  const trainedIds = Array.from(new Set(done.flatMap((t) => t.entries.map((e) => e.exerciseId))));
  const [exId, setExId] = useState(trainedIds.includes('ex-maxhang') ? 'ex-maxhang' : trainedIds[0] ?? '');
  const [climbType, setClimbType] = useState<'boulder' | 'route'>('boulder');
  const [hangMode, setHangMode] = useState<'added' | 'pct'>('pct');

  const { isPro } = usePro();
  const upsell = useUpsell();
  const hangPct = isPro && isHang(exById.get(exId)) && hangMode === 'pct';
  const progress = useMemo(() => done.slice().reverse().map((t) => {
    const e = t.entries.find((x) => x.exerciseId === exId);
    if (!e) return null;
    if (hangPct) {
      // % body weight uses the weight saved with that workout, else today's profile weight.
      const bw = t.bodyWeightKg ?? data.user.weightKg;
      if (bw == null) return null;
      const added = Math.max(...e.sets.map((s) => s.weight ?? 0));
      return { label: fmtDay(t.startedAt), v: Math.round(pctBodyWeight(bw, toKg(added, unit))) };
    }
    const v = Math.max(...e.sets.map((s) => s.weight ?? s.seconds ?? s.reps ?? 0));
    return { label: fmtDay(t.startedAt), v };
  }).filter(Boolean) as { label: string; v: number }[], [done, exId, hangPct, data.user.weightKg, unit]);

  const corr = useMemo(() => {
    const tw = trainingWeekly(data.training, exId);
    const cw = climbingWeekly(data.climbs, climbType);
    const keys = Array.from(tw.keys()).filter((k) => cw.has(k)).sort();
    const xs = keys.map((k) => tw.get(k) as number), ys = keys.map((k) => cw.get(k) as number);
    const lo = (a: number[]) => Math.min(...a), hi = (a: number[]) => Math.max(...a);
    const norm = (a: number[], v: number) => (hi(a) === lo(a) ? 50 : ((v - lo(a)) / (hi(a) - lo(a))) * 100);
    return { r: pearson(xs, ys), n: keys.length, rows: keys.map((k, i) => ({ label: fmtDay(k + 'T12:00:00'), t: Math.round(norm(xs, xs[i])), c: Math.round(norm(ys, ys[i])), tv: xs[i], cv: ys[i] })) };
  }, [data.training, data.climbs, exId, climbType]);
  const ex = exById.get(exId);
  const exUnit = ex ? (hangPct ? '% body weight' : ex.kind === 'weight_reps' || ex.kind === 'weight_time' ? unit + ' added' : ex.kind === 'time' ? 's' : 'reps') : '';
  const strength = corr.r == null ? null : Math.abs(corr.r) >= 0.6 ? 'Strong' : Math.abs(corr.r) >= 0.3 ? 'Moderate' : 'Weak';

  const start = (routineId: string | null) => {
    const r = startTraining(data, routineId ? data.routines.find((x) => x.id === routineId) ?? null : null);
    replace(r.data);
  };

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <H1 sub={data.user.isDemo ? <span className="inline-flex items-center gap-2"><DemoBadge />Sample training log</span> : done.length + ' workouts logged'}>Training</H1>
        <Button variant="primary" onClick={() => start(null)}><Plus size={18} strokeWidth={2.6} aria-hidden="true" />Empty workout</Button>
      </header>

      <section className="flex flex-col gap-2.5" aria-labelledby="rt-h">
        <H2 id="rt-h" right={<button className="text-[13px] font-semibold text-route" onClick={() => setRoutine({ id: '', name: '', exerciseIds: [] })}>New routine</button>}>Routines</H2>
        <div className="grid gap-2.5 sm:grid-cols-2 duo:grid-cols-(--duo-split) duo:gap-x-[41px] xl:grid-cols-4">
          {data.routines.map((r) => (
            <div key={r.id} data-row className="flex flex-col gap-2 rounded-[18px] border border-line bg-surface p-3.5">
              <div className="flex items-start gap-2">
                <span className="flex-1 font-display text-[17px] font-extrabold">{r.name}</span>
                <IconButton label={'Edit routine ' + r.name} className="h-9 w-9 bg-transparent text-muted" onClick={() => setRoutine(r)}><Pencil size={15} aria-hidden="true" /></IconButton>
                <IconButton label={'Delete routine ' + r.name} className="h-9 w-9 bg-transparent text-muted" onClick={() => { update((d) => deleteRoutine(d, r.id)); toast('Deleted routine ' + r.name, { label: 'Undo', onClick: () => update((d) => ({ ...d, routines: [...d.routines, r] })) }); }}><Trash2 size={15} aria-hidden="true" /></IconButton>
              </div>
              <span className="flex gap-1.5">{r.exerciseIds.slice(0, 5).map((id, i) => { const x = exById.get(id); return x ? <button key={id + i} type="button" aria-label={'How to do ' + x.name} onClick={() => setInfo(x)}><ExerciseThumb id={id} size={44} /></button> : null; })}</span>
              <span className="text-xs text-muted">{r.exerciseIds.map((id) => exById.get(id)?.name ?? 'Exercise').join(' · ')}</span>
              <Button size="sm" variant="secondary" className="mt-auto" onClick={() => start(r.id)}>Start</Button>
            </div>
          ))}
        </div>
      </section>

      <a href={href('/training/strength')} className="flex items-center gap-3 rounded-[18px] border border-line bg-surface p-3.5">
        <Gauge size={22} className="shrink-0 text-blue" aria-hidden="true" />
        <span className="flex flex-1 flex-col"><b className="font-display text-[17px] font-extrabold">Finger strength</b><span className="text-xs text-muted">Max pull with a Tindeq Progressor</span></span>
        <ChevronRight size={18} aria-hidden="true" />
      </a>

      <LoadCalculator key={data.settings.units + (data.user.weightKg ?? '')} />

      <div className="grid gap-4 duo:grid-cols-(--duo-split) duo:gap-x-[41px] lg:grid-cols-2">
        <Card className="flex flex-col gap-3">
          <H2>Exercise progress</H2>
          {trainedIds.length === 0 ? <p className="m-0 text-sm text-muted">Finish a workout to see progress.</p> : (
            <>
              <select aria-label="Exercise" className={inputCls} value={exId} onChange={(e) => setExId(e.target.value)}>
                {trainedIds.map((id) => <option key={id} value={id}>{exById.get(id)?.name ?? id}</option>)}
              </select>
              {isHang(ex) && <Segmented size="sm" label="Show" value={hangPct ? 'pct' : 'added'} onChange={(v) => (v === 'pct' && !isPro ? upsell({ title: 'Hangboard history in % of body weight', body: 'Pro charts every hang as a share of your body weight, using the weight saved with each workout, so progress stays comparable as your weight changes.' }) : setHangMode(v))} options={[{ value: 'pct', label: <LockLabel locked={!isPro}>% body weight</LockLabel> }, { value: 'added', label: 'Added weight' }]} />}
              {hangPct && progress.length === 0 && <p className="m-0 text-sm text-muted">Add your weight in Profile to see hangs as % of body weight.</p>}
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={progress} margin={{ top: 8, right: 4, bottom: 0, left: -18 }}>
                    <CartesianGrid stroke={p.grid} vertical={false} />
                    <XAxis dataKey="label" tick={{ stroke: p.muted, fontSize: 11 }} tickLine={false} axisLine={{ stroke: p.grid }} minTickGap={24} />
                    <YAxis tick={{ stroke: p.muted, fontSize: 11 }} tickLine={false} axisLine={false} />
                    <Tooltip content={(tp: any) => <ChartTip {...tp} rows={(d: any) => [{ name: 'Best set', value: d.v + ' ' + exUnit, color: p.blue }]} />} />
                    <Line dataKey="v" stroke={p.blue} strokeWidth={3} dot={{ r: 3 }} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <span className="text-xs text-muted">Best set per workout, in {exUnit}.{hangPct ? ' Uses the body weight saved with each workout.' : ''}</span>
            </>
          )}
        </Card>

        <Card className="flex flex-col gap-3">
          <H2>Training and climbing</H2>
          <div className="flex flex-wrap gap-2">
            <Segmented size="sm" label="Climbing metric" value={climbType} onChange={setClimbType} options={[{ value: 'boulder', label: 'Top boulder' }, { value: 'route', label: 'Top route' }]} />
            <span className="self-center text-xs text-muted">vs {ex?.name ?? 'exercise'}, weekly</span>
          </div>
          {corr.n < 3 ? <p className="m-0 text-sm text-muted">Need at least 3 weeks with both training and climbing logged.</p> : (
            <>
              <div className="h-[170px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={corr.rows} margin={{ top: 8, right: 4, bottom: 0, left: -30 }}>
                    <XAxis dataKey="label" tick={{ stroke: p.muted, fontSize: 10 }} tickLine={false} axisLine={{ stroke: p.grid }} minTickGap={28} />
                    <YAxis hide domain={[0, 100]} />
                    <Tooltip content={(tp: any) => <ChartTip {...tp} rows={(d: any) => [{ name: ex?.name ?? 'Training', value: d.tv + ' ' + exUnit, color: p.blue }, { name: climbType === 'boulder' ? 'Top boulder' : 'Top route', value: gradeLabel(climbType, d.cv), color: p.boulder }]} />} />
                    <Line dataKey="t" stroke={p.blue} strokeWidth={3} dot={false} isAnimationActive={false} />
                    <Line dataKey="c" stroke={p.boulder} strokeWidth={3} strokeDasharray="6 5" dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="rounded-xl bg-surface-2 p-3">
                <span className="flex items-baseline justify-between"><b className="text-sm">{strength} {corr.r != null && corr.r < 0 ? 'negative' : 'positive'} link</b><span className="font-mono text-[13px] text-blue">r = {corr.r?.toFixed(2)} · {corr.n} weeks</span></span>
                <p className="m-0 mt-1 text-xs leading-relaxed text-muted">This shows the two moved together in your logs, not that one caused the other. Sleep, skin, route setting, which climbs you picked and plain time on the wall all play a part.</p>
              </div>
            </>
          )}
        </Card>
      </div>

      <section className="flex flex-col gap-2.5" aria-labelledby="hist-h">
        <H2 id="hist-h">Recent workouts</H2>
        {done.length === 0 && <Empty title="No workouts yet" body="Start a routine or an empty workout. Sets, rest and previous numbers are tracked for you." />}
        {done.slice(0, 12).map((t) => (
          <div key={t.id} className="rounded-2xl border border-line bg-surface">
            <button onClick={() => setOpenId(openId === t.id ? null : t.id)} aria-expanded={openId === t.id} className="flex w-full items-center gap-3 px-3.5 py-3 text-left">
              <span className="flex flex-1 flex-col"><b className="text-[15px]">{t.name}</b><span className="text-xs text-muted">{fmtDayYear(t.startedAt)} · {fmtDuration(new Date(t.endedAt as string).getTime() - new Date(t.startedAt).getTime())} · {t.entries.reduce((s, e) => s + e.sets.length, 0)} sets</span></span>
              <ChevronDown size={18} className={cx('transition-transform', openId === t.id && 'rotate-180')} aria-hidden="true" />
            </button>
            {openId === t.id && (
              <div className="anim-fade flex flex-col gap-3 px-3.5 pb-3.5">
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {t.entries.map((e) => <li key={e.id} className="flex items-center gap-2.5 text-sm"><ExerciseThumb id={e.exerciseId} size={40} /><span className="flex min-w-0 flex-col"><b>{exById.get(e.exerciseId)?.name ?? 'Exercise'}</b><span className="font-mono text-xs text-muted">{setSummary(e, exById.get(e.exerciseId), unit)}</span></span></li>)}
                </ul>
                <div className="flex gap-2 duo:max-w-[420px]">
                  <Button size="sm" variant="secondary" className="flex-1" onClick={() => onEdit(t.id)}><Pencil size={15} aria-hidden="true" />Edit workout</Button>
                  <Button size="sm" variant="danger" onClick={() => { update((d) => deleteTraining(d, t.id)); toast('Deleted ' + t.name, { label: 'Undo', onClick: () => update((d) => ({ ...d, training: [...d.training, t].sort((a, b) => a.startedAt.localeCompare(b.startedAt)) })) }); }}><Trash2 size={15} aria-hidden="true" />Delete</Button>
                </div>
              </div>
            )}
          </div>
        ))}
      </section>

      <RoutineSheet key={routine ? routine.id || 'new' : 'none'} routine={routine} onClose={() => setRoutine(null)} />
      <ExerciseInfoSheet ex={info} onClose={() => setInfo(null)} />
    </div>
  );
}

type Rest = { end: number; total: number };
const REST_KEY = 'dynomark.rest';
/** This workout's countdown, unless it ran out more than ten minutes ago. */
function savedRest(id: string): Rest | null {
  try {
    const r = JSON.parse(localStorage.getItem(REST_KEY) ?? 'null');
    return r && r.id === id && r.end > Date.now() - 600000 ? { end: r.end, total: r.total } : null;
  } catch { return null; }
}

function Workout({ t }: { t: TrainingSession }) {
  const { data, update } = useStore();
  const toast = useToast();
  const now = useNow(250);
  const unit = data.settings.units;
  const exById = useMemo(() => new Map(data.exercises.map((e) => [e.id, e])), [data.exercises]);
  // Kept outside this screen, so leaving Train (to log a climb, say) doesn't lose the countdown.
  const [rest, setRestState] = useState<Rest | null>(() => savedRest(t.id));
  const setRest = useCallback((r: Rest | null) => {
    setRestState(r);
    try { if (r) localStorage.setItem(REST_KEY, JSON.stringify({ ...r, id: t.id })); else localStorage.removeItem(REST_KEY); } catch { /* the countdown then lasts only while this screen is open */ }
    liveRest(r ? Math.max(0, (r.end - Date.now()) / 1000) : 0);
  }, [t.id]);
  const [picker, setPicker] = useState(false);
  const [confirm, setConfirm] = useState<'discard' | null>(null);
  const remaining = rest ? Math.max(0, Math.ceil((rest.end - now) / 1000)) : 0;

  useEffect(() => {
    if (rest && remaining === 0) {
      setRest(null);
      if (navigator.vibrate) navigator.vibrate([80, 60, 80]);
      void haptic('success');
      toast('Rest over. Next set.');
    }
  }, [rest, remaining, toast, setRest]);

  const prevFor = (exId: string) => {
    for (let i = data.training.length - 1; i >= 0; i--) {
      const s = data.training[i];
      if (s.id === t.id || !s.endedAt) continue;
      const e = s.entries.find((x) => x.exerciseId === exId);
      if (e) return e;
    }
    return null;
  };
  const upd = (fn: (x: TrainingSession) => TrainingSession) => update((d) => updateTraining(d, t.id, fn));
  const updEntry = (eid: string, fn: (e: TrainingEntry) => TrainingEntry) => upd((x) => ({ ...x, entries: x.entries.map((e) => (e.id === eid ? fn(e) : e)) }));
  const addEntry = (ex: Exercise) => {
    const prev = prevFor(ex.id);
    upd((x) => ({ ...x, entries: [...x.entries, { id: uid('te'), exerciseId: ex.id, sets: blankSets(prev) }] }));
  };
  const doneSets = t.entries.reduce((s, e) => s + e.sets.filter((x) => x.done).length, 0);
  const allSets = t.entries.reduce((s, e) => s + e.sets.length, 0);

  const finish = () => {
    if (doneSets === 0) { toast('Tick at least one set, or discard the workout'); return; }
    if (rest) setRest(null);
    update((d) => finishTraining(d));
    toast('Workout saved: ' + doneSets + ' sets in ' + fmtDuration(Date.now() - new Date(t.startedAt).getTime()));
  };

  return (
    <div className="flex flex-col gap-4 pb-24">
      <header className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="font-mono text-xs text-route">● {fmtClock((now - new Date(t.startedAt).getTime()) / 1000)} · {doneSets}/{allSets} sets</span>
          <input aria-label="Workout name" value={t.name} onChange={(e) => upd((x) => ({ ...x, name: e.target.value }))} className="w-full bg-transparent font-display text-[26px] font-extrabold tracking-tight text-ink" />
        </div>
        <Button variant="ghost" onClick={() => setConfirm('discard')}>Discard</Button>
        <Button variant="primary" onClick={finish}><Check size={18} aria-hidden="true" />Finish</Button>
      </header>

      {t.entries.length === 0 && <Empty title="Empty workout" body="Add an exercise to start logging sets." />}

      {t.entries.map((e) => {
        const ex = exById.get(e.exerciseId);
        if (!ex) return null;
        return (
          <EntryEditor
            key={e.id} e={e} ex={ex} prev={prevFor(ex.id)} live bw={data.user.weightKg} unit={unit}
            onChange={(fn) => updEntry(e.id, fn)}
            onRemove={() => upd((x) => ({ ...x, entries: x.entries.filter((y) => y.id !== e.id) }))}
            onSetDone={(done) => { if (done) { void haptic('light'); setRest({ end: Date.now() + ex.defaultRest * 1000, total: ex.defaultRest }); } }}
          />
        );
      })}

      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" className="flex-1 border-dashed text-route" onClick={() => setPicker(true)}><Plus size={18} aria-hidden="true" />Add exercise</Button>
        {t.entries.length > 0 && <Button variant="ghost" onClick={() => { update((d) => saveRoutine(d, t.name, t.entries.map((e) => e.exerciseId))); toast('Saved as routine: ' + t.name); }}>Save as routine</Button>}
      </div>

      {rest && (
        <div role="timer" aria-live="off" className="anim-rise fixed left-3 right-[calc(12px+var(--sa-right))] bottom-[calc(96px+var(--sa-bottom))] z-40 flex items-center gap-2 overflow-hidden rounded-[18px] bg-ink py-2.5 pl-4 pr-2.5 text-bg shadow-2xl duo:left-[496px] duo:right-[calc(20px+var(--sa-right))] lg:bottom-6 lg:left-auto lg:right-6 lg:w-[420px]">
          <span className="absolute bottom-0 left-0 h-1 bg-orange" style={{ width: (remaining / rest.total) * 100 + '%' }} aria-hidden="true" />
          <Timer size={20} aria-hidden="true" />
          <span className="flex flex-1 flex-col"><span className="text-[11px] font-bold uppercase tracking-[0.08em] opacity-70">Rest</span><b className="font-mono text-2xl">{fmtClock(remaining)}</b></span>
          <button aria-label="15 seconds less" onClick={() => setRest(remaining <= 15 ? null : { ...rest, end: rest.end - 15000 })} className="h-11 w-12 rounded-xl bg-bg/15 text-sm font-bold">−15</button>
          <button aria-label="15 seconds more" onClick={() => setRest({ end: rest.end + 15000, total: Math.max(rest.total, remaining + 15) })} className="h-11 w-12 rounded-xl bg-bg/15 text-sm font-bold">+15</button>
          <button onClick={() => setRest(null)} className="h-11 rounded-xl bg-bg px-3.5 text-sm font-bold text-ink">Skip</button>
        </div>
      )}

      <ExercisePicker open={picker} onClose={() => setPicker(false)} onPick={addEntry} />

      <Sheet open={confirm === 'discard'} onClose={() => setConfirm(null)} title="Discard workout?" footer={<div className="flex gap-2"><Button variant="ghost" className="flex-1" onClick={() => setConfirm(null)}>Keep going</Button><Button variant="danger" className="flex-1" onClick={() => { if (rest) setRest(null); update((d) => discardTraining(d)); setConfirm(null); toast('Workout discarded'); }}><X size={16} aria-hidden="true" />Discard</Button></div>}>
        <p className="m-0 text-sm text-muted">The {doneSets} completed sets in this workout won’t be saved.</p>
      </Sheet>
    </div>
  );
}

const MIN = 60000;
const move = <T,>(list: T[], i: number, to: number) => { const a = list.slice(); const [x] = a.splice(i, 1); a.splice(to, 0, x); return a; };

/** Change a finished workout: name, date, length, exercises and sets. Nothing is saved until Save. */
function EditWorkout({ t, onClose }: { t: TrainingSession; onClose: () => void }) {
  const { data, update } = useStore();
  const toast = useToast();
  const unit = data.settings.units;
  const exById = useMemo(() => new Map(data.exercises.map((e) => [e.id, e])), [data.exercises]);
  const [draft, setDraft] = useState<TrainingSession>(t);
  const [when, setWhen] = useState(toLocalInput(new Date(t.startedAt)));
  const [mins, setMins] = useState(String(Math.max(1, Math.round((new Date(t.endedAt ?? t.startedAt).getTime() - new Date(t.startedAt).getTime()) / MIN))));
  const [picker, setPicker] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const updEntry = (eid: string, fn: (e: TrainingEntry) => TrainingEntry) => setDraft((x) => ({ ...x, entries: x.entries.map((e) => (e.id === eid ? fn(e) : e)) }));
  const start = new Date(when);
  const bad = Number.isNaN(start.getTime()) ? 'That date and time is not valid.' : start.getTime() > Date.now() ? 'The date and time is in the future.' : !(Number(mins) >= 1) ? 'Enter how long it took, in minutes.' : null;

  const save = () => {
    if (bad) { toast(bad); return; }
    // Same minute as before: keep the exact time.
    const startedAt = when === toLocalInput(new Date(t.startedAt)) ? t.startedAt : start.toISOString();
    if (Date.parse(startedAt) + Math.min(720, Number(mins)) * MIN > Date.now() + MIN) { toast('That would end in the future. Check the start time and minutes.'); return; }
    const next: TrainingSession = { ...draft, name: draft.name.trim() || 'Workout', startedAt, endedAt: new Date(Date.parse(startedAt) + Math.min(720, Number(mins)) * MIN).toISOString() };
    if (!next.entries.some((e) => e.sets.some((s) => s.reps != null || s.seconds != null || s.weight != null || s.done))) { toast('Keep at least one set, or delete the workout'); return; }
    update((d) => replaceTraining(d, next));
    toast('Workout updated');
    onClose();
  };
  const remove = () => {
    update((d) => deleteTraining(d, t.id));
    toast('Deleted ' + t.name, { label: 'Undo', onClick: () => update((d) => ({ ...d, training: [...d.training, t].sort((a, b) => a.startedAt.localeCompare(b.startedAt)) })) });
    onClose();
  };

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center gap-3">
        <IconButton label="Back without saving" onClick={onClose}><ArrowLeft size={20} aria-hidden="true" /></IconButton>
        <div className="min-w-0 flex-1"><H1>Edit workout</H1></div>
        <IconButton label="Delete workout" className="text-danger" onClick={() => setConfirm(true)}><Trash2 size={18} aria-hidden="true" /></IconButton>
      </header>
      <Card className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5 text-[13px] text-muted">Name<input className={inputCls} value={draft.name} maxLength={60} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
        <div className="grid gap-3 sm:grid-cols-2 duo:grid-cols-(--duo-inner) duo:gap-x-[41px]">
          <label className="flex min-w-0 flex-col gap-1.5 text-[13px] text-muted">Date and time<input type="datetime-local" className={cx(inputCls, 'min-w-0')} value={when} onChange={(e) => setWhen(e.target.value)} /></label>
          <label className="flex min-w-0 flex-col gap-1.5 text-[13px] text-muted">Minutes<input type="number" inputMode="numeric" min={1} max={720} className={inputCls} value={mins} onChange={(e) => setMins(e.target.value)} /></label>
        </div>
      </Card>

      {draft.entries.length === 0 && <Empty title="No exercises" body="Add an exercise, or delete the workout." />}
      {draft.entries.map((e, i) => {
        const ex = exById.get(e.exerciseId);
        if (!ex) return null;
        return (
          <EntryEditor
            key={e.id} e={e} ex={ex} live={false} bw={draft.bodyWeightKg ?? data.user.weightKg} unit={unit}
            onChange={(fn) => updEntry(e.id, fn)}
            onRemove={() => setDraft((x) => ({ ...x, entries: x.entries.filter((y) => y.id !== e.id) }))}
            onMove={{ up: i > 0 ? () => setDraft((x) => ({ ...x, entries: move(x.entries, i, i - 1) })) : undefined, down: i < draft.entries.length - 1 ? () => setDraft((x) => ({ ...x, entries: move(x.entries, i, i + 1) })) : undefined }}
          />
        );
      })}
      <Button variant="ghost" className="border-dashed text-route" onClick={() => setPicker(true)}><Plus size={18} aria-hidden="true" />Add exercise</Button>

      <div data-savebar className="sticky bottom-[calc(84px+var(--sa-bottom))] z-20 -mx-5 flex gap-2.5 border-t border-line bg-bg/95 px-5 py-3 backdrop-blur lg:bottom-4 lg:mx-0 lg:rounded-2xl lg:border lg:px-3">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="primary" className="flex-1" onClick={save}><Check size={18} aria-hidden="true" />Save changes</Button>
      </div>

      <ExercisePicker open={picker} onClose={() => setPicker(false)} onPick={(ex) => setDraft((x) => ({ ...x, entries: [...x.entries, { id: uid('te'), exerciseId: ex.id, sets: [{ done: false }] }] }))} />
      <Sheet open={confirm} onClose={() => setConfirm(false)} title="Delete this workout?" footer={<div className="flex gap-2"><Button variant="ghost" className="flex-1" onClick={() => setConfirm(false)}>Keep it</Button><Button variant="danger" className="flex-1" onClick={remove}>Delete</Button></div>}>
        <p className="m-0 text-sm text-muted">{t.name}, {fmtDayYear(t.startedAt)}, is removed from your training log and charts.</p>
      </Sheet>
    </div>
  );
}

/** New routine, or change one: name, exercises and their order. */
function RoutineSheet({ routine, onClose }: { routine: Routine | null; onClose: () => void }) {
  const { data, update } = useStore();
  const toast = useToast();
  const [name, setName] = useState(routine?.name ?? '');
  const [ids, setIds] = useState<string[]>(routine?.exerciseIds ?? []);
  const [picker, setPicker] = useState(false);
  const exById = useMemo(() => new Map(data.exercises.map((e) => [e.id, e])), [data.exercises]);
  if (!routine) return null;
  const save = () => {
    update((d) => (routine.id ? updateRoutine(d, routine.id, name.trim(), ids) : saveRoutine(d, name.trim(), ids)));
    toast('Saved routine ' + name.trim());
    onClose();
  };
  return (
    <>
      <Sheet open={!picker} onClose={onClose} title={routine.id ? 'Edit routine' : 'New routine'} footer={<Button variant="primary" className="w-full" disabled={!name.trim() || ids.length === 0} onClick={save}>Save routine</Button>}>
        <label className="flex flex-col gap-1.5 text-[13px] text-muted">Name<input className={inputCls} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="e.g. Tuesday board" /></label>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {ids.map((id, i) => (
            <li key={id + i} className="flex items-center gap-2 rounded-2xl border border-line bg-bg p-1.5">
              <ExerciseThumb id={id} size={44} />
              <b className="min-w-0 flex-1 text-sm leading-tight">{exById.get(id)?.name ?? 'Exercise'}</b>
              {i > 0 && <IconButton label={'Move ' + (exById.get(id)?.name ?? '') + ' up'} className="h-10 w-9 bg-transparent text-muted" onClick={() => setIds(move(ids, i, i - 1))}><ArrowUp size={16} aria-hidden="true" /></IconButton>}
              {i < ids.length - 1 && <IconButton label={'Move ' + (exById.get(id)?.name ?? '') + ' down'} className="h-10 w-9 bg-transparent text-muted" onClick={() => setIds(move(ids, i, i + 1))}><ArrowDown size={16} aria-hidden="true" /></IconButton>}
              <IconButton label={'Remove ' + (exById.get(id)?.name ?? '')} className="h-10 w-10 text-muted" onClick={() => setIds(ids.filter((_, j) => j !== i))}><Trash2 size={15} aria-hidden="true" /></IconButton>
            </li>
          ))}
        </ul>
        <Button variant="ghost" className="border-dashed text-route" onClick={() => setPicker(true)}><Plus size={18} aria-hidden="true" />Add exercise</Button>
      </Sheet>
      <ExercisePicker open={picker} onClose={() => setPicker(false)} onPick={(ex) => setIds((x) => [...x, ex.id])} />
    </>
  );
}

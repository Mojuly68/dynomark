import { useState } from 'react';
import { ArrowDown, ArrowUp, Check, Info, Plus, Search, Trash2 } from 'lucide-react';
import { useStore } from '../store/Store';
import { useToast } from './Toast';
import { Button, IconButton, Sheet, cx, inputCls } from './ui';
import { ExerciseMotion, ExerciseThumb } from './ExerciseArt';
import { CATEGORY_LABEL } from '../data/exercises';
import { EXERCISE_GUIDES } from '../data/exerciseGuides';
import { addExercise } from '../store/actions';
import { fmtClock } from '../lib/dates';
import { isHang, pctBodyWeight, toKg } from '../lib/load';
import type { Exercise, ExerciseCategory, ExerciseKind, TrainingEntry, TrainingSet } from '../types';

export const KIND_LABEL: Record<ExerciseKind, string> = { weight_reps: 'Weight × reps', weight_time: 'Added weight × time', reps: 'Reps', time: 'Time' };

export function setSummary(e: TrainingEntry, ex: Exercise | undefined, unit: string) {
  const done = e.sets.filter((s) => s.done || s.reps != null || s.seconds != null);
  if (!done.length || !ex) return '—';
  return done.map((s) => {
    const w = s.weight ? (s.weight > 0 ? '+' : '−') + Math.abs(s.weight) + ' ' + unit + ' × ' : ex.kind === 'weight_reps' || ex.kind === 'weight_time' ? 'BW × ' : '';
    return w + (ex.kind === 'time' || ex.kind === 'weight_time' ? (s.seconds ?? 0) + 's' : (s.reps ?? 0));
  }).join(', ');
}

/** The body of an exercise guide: moving drawing, what it is, steps. */
export function ExerciseGuideBody({ ex }: { ex: Exercise }) {
  const g = EXERCISE_GUIDES[ex.id];
  return (
    <>
      <ExerciseMotion id={ex.id} name={ex.name} />
      <p className="m-0 text-xs text-muted">{CATEGORY_LABEL[ex.category]} · {KIND_LABEL[ex.kind]} · rest {fmtClock(ex.defaultRest)}{g ? ' · ' + g.need : ''}</p>
      {g ? (
        <>
          <p className="m-0 text-[15px] leading-relaxed">{g.what}</p>
          <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
            {g.steps.map((s, i) => (
              <li key={s} className="flex gap-3 text-[15px] leading-snug"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent font-mono text-xs font-bold text-accent-ink">{i + 1}</span><span>{s}</span></li>
            ))}
          </ol>
          <p className="m-0 rounded-[14px] border border-orange/40 bg-orange/10 px-3.5 py-2.5 text-sm leading-snug">{g.tip}</p>
        </>
      ) : <p className="m-0 whitespace-pre-line text-[15px] leading-relaxed">{ex.about || 'Your own exercise.'}</p>}
    </>
  );
}

export function ExerciseInfoSheet({ ex, onClose }: { ex: Exercise | null; onClose: () => void }) {
  return <Sheet open={!!ex} onClose={onClose} title={ex?.name ?? ''}>{ex && <ExerciseGuideBody ex={ex} />}</Sheet>;
}

/** One exercise in a workout: its sets, notes and controls. Used while training and when editing a saved workout. */
export function EntryEditor({ e, ex, prev, onChange, onRemove, onMove, onSetDone, live, bw, unit }: {
  e: TrainingEntry; ex: Exercise; prev?: TrainingEntry | null; live: boolean; bw?: number; unit: 'lb' | 'kg';
  onChange: (fn: (e: TrainingEntry) => TrainingEntry) => void;
  onRemove: () => void;
  onMove?: { up?: () => void; down?: () => void };
  onSetDone?: (done: boolean) => void;
}) {
  const [info, setInfo] = useState(false);
  const weighted = ex.kind === 'weight_reps' || ex.kind === 'weight_time';
  const timed = ex.kind === 'time' || ex.kind === 'weight_time';
  const hang = isHang(ex);
  const updSet = (i: number, patch: Partial<TrainingSet>) => onChange((x) => ({ ...x, sets: x.sets.map((s, j) => (j === i ? { ...s, ...patch } : s)) }));
  // Ticking a set left empty means "same as last time".
  const blank = (s: TrainingSet) => s.weight == null && s.reps == null && s.seconds == null;
  const cols = live ? 'grid-cols-[28px_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_44px] duo:grid-cols-[28px_421px_minmax(0,1fr)_minmax(0,1fr)_44px]' : 'grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)_44px] duo:grid-cols-[28px_386px_minmax(0,1fr)_44px] duo:[&>:nth-child(3)]:ml-[35px]';
  return (
    <section className="flex flex-col gap-2 rounded-[20px] border border-line bg-surface p-3.5" aria-label={ex.name}>
      <div className="flex items-start gap-2.5">
        <button type="button" onClick={() => setInfo(true)} aria-label={'How to do ' + ex.name} className="shrink-0"><ExerciseThumb id={ex.id} size={48} /></button>
        <div className="flex min-w-0 flex-1 flex-col"><h2 className="m-0 text-base font-bold text-route">{ex.name}</h2><span className="text-xs text-muted">{CATEGORY_LABEL[ex.category]} · rest {fmtClock(ex.defaultRest)}{prev && !live ? ' · last: ' + setSummary(prev, ex, unit) : ''}</span></div>
        {onMove?.up && <IconButton type="button" label={'Move ' + ex.name + ' up'} className="h-10 w-9 bg-transparent text-muted" onClick={onMove.up}><ArrowUp size={16} aria-hidden="true" /></IconButton>}
        {onMove?.down && <IconButton type="button" label={'Move ' + ex.name + ' down'} className="h-10 w-9 bg-transparent text-muted" onClick={onMove.down}><ArrowDown size={16} aria-hidden="true" /></IconButton>}
        {!onMove && <IconButton type="button" label={'How to do ' + ex.name} className="h-10 w-10 text-muted" onClick={() => setInfo(true)}><Info size={16} aria-hidden="true" /></IconButton>}
        <IconButton type="button" label={'Remove ' + ex.name} className="h-10 w-10 text-muted" onClick={onRemove}><Trash2 size={16} aria-hidden="true" /></IconButton>
      </div>
      <div className={cx('grid items-center gap-1.5 text-[11px] uppercase tracking-[0.06em] text-muted', cols)}>
        <span>Set</span>{live && <span>Previous</span>}<span className="text-center">{weighted ? '+' + unit : '—'}</span><span className="text-center">{timed ? 'sec' : 'reps'}</span><span />
      </div>
      {e.sets.map((s, i) => {
        const ps = prev?.sets[i];
        return (
          <div key={i} className={cx('grid items-center gap-1.5 rounded-xl py-0.5', cols, live && s.done && 'bg-accent/10')}>
            <span className="text-center font-mono text-sm font-bold">{i + 1}</span>
            {live && <span className="truncate font-mono text-xs text-muted">{ps ? (weighted ? (ps.weight ? (ps.weight > 0 ? '+' : '−') + Math.abs(ps.weight) : 'BW') + ' × ' : '') + (timed ? (ps.seconds ?? 0) + 's' : ps.reps ?? 0) : '—'}</span>}
            <input aria-label={'Set ' + (i + 1) + (hang ? ' added weight, negative for assisted' : ' added weight')} disabled={!weighted} type="number" inputMode={hang ? 'text' : 'decimal'} min={hang ? undefined : 0} value={weighted ? s.weight ?? '' : ''} placeholder={weighted ? '0' : '—'} onChange={(ev) => { const v = ev.target.value; if (v === '' || v === '-') { updSet(i, { weight: undefined }); return; } const n = Number(v); if (Number.isFinite(n)) updSet(i, { weight: hang ? n : Math.max(0, n) }); }} className="h-10 w-full rounded-[10px] border border-line bg-bg text-center font-mono text-base font-bold text-ink disabled:opacity-40" />
            <input aria-label={'Set ' + (i + 1) + (timed ? ' seconds' : ' reps')} type="number" inputMode="numeric" min={0} value={(timed ? s.seconds : s.reps) ?? ''} placeholder="0" onChange={(ev) => updSet(i, timed ? { seconds: ev.target.value === '' ? undefined : Math.max(0, Number(ev.target.value)) } : { reps: ev.target.value === '' ? undefined : Math.max(0, Number(ev.target.value)) })} className="h-10 w-full rounded-[10px] border border-line bg-bg text-center font-mono text-base font-bold text-ink" />
            {live ? (
              <button type="button" aria-pressed={s.done} aria-label={(s.done ? 'Undo set ' : 'Complete set ') + (i + 1)} onClick={() => { updSet(i, { ...(!s.done && blank(s) && ps ? { weight: ps.weight, reps: ps.reps, seconds: ps.seconds } : {}), done: !s.done }); onSetDone?.(!s.done); }} className={cx('flex h-10 w-11 items-center justify-center rounded-[10px]', s.done ? 'bg-accent text-accent-ink' : 'bg-surface-2 text-muted')}>
                <Check size={18} strokeWidth={3} aria-hidden="true" />
              </button>
            ) : (
              <IconButton type="button" label={'Remove set ' + (i + 1)} className="h-10 w-11 text-muted" disabled={e.sets.length === 1} onClick={() => onChange((x) => ({ ...x, sets: x.sets.filter((_, j) => j !== i) }))}><Trash2 size={15} aria-hidden="true" /></IconButton>
            )}
          </div>
        );
      })}
      {hang && (
        <p className="m-0 font-mono text-xs text-muted">{bw == null
          ? 'Add your weight in Profile to see % body weight. Negative weight = pulley or band.'
          : '% body weight: ' + e.sets.map((s) => (blank(s) ? '–' : Math.round(pctBodyWeight(bw, toKg(s.weight ?? 0, unit))) + '%')).join(' · ')}</p>
      )}
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="secondary" className="flex-1" onClick={() => onChange((x) => ({ ...x, sets: [...x.sets, { ...(x.sets.at(-1) ?? {}), done: live ? false : !!x.sets.at(-1)?.done }] }))}>+ Add set</Button>
        {live && e.sets.length > 1 && <Button type="button" size="sm" variant="ghost" onClick={() => onChange((x) => ({ ...x, sets: x.sets.slice(0, -1) }))}>Remove last</Button>}
      </div>
      <input aria-label={'Notes for ' + ex.name} value={e.notes ?? ''} onChange={(ev) => onChange((x) => ({ ...x, notes: ev.target.value }))} placeholder="Notes (edge, grip, how it felt)" className="min-h-10 rounded-[10px] border border-transparent bg-transparent px-1 text-base text-ink placeholder:text-muted focus:border-line" />
      <ExerciseInfoSheet ex={info ? ex : null} onClose={() => setInfo(false)} />
    </section>
  );
}

/** Add-exercise sheet: search, pictures and descriptions, a guide for each, and custom exercises. */
export function ExercisePicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (ex: Exercise) => void }) {
  const { data, update } = useStore();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [guide, setGuide] = useState<Exercise | null>(null);
  const [custom, setCustom] = useState<{ name: string; category: ExerciseCategory; kind: ExerciseKind; rest: number; about: string } | null>(null);
  const t = q.trim().toLowerCase();
  const about = (e: Exercise) => EXERCISE_GUIDES[e.id]?.short ?? e.about ?? '';
  const lib = data.exercises.filter((e) => !t || (e.name + ' ' + CATEGORY_LABEL[e.category] + ' ' + about(e)).toLowerCase().includes(t));
  const close = () => { setQ(''); setGuide(null); setCustom(null); onClose(); };
  const pick = (e: Exercise) => { onPick(e); close(); };
  const create = () => {
    if (!custom) return;
    const r = addExercise(data, { name: custom.name.trim(), category: custom.category, kind: custom.kind, defaultRest: custom.rest, about: custom.about.trim() || undefined });
    update((d) => ({ ...d, exercises: [...d.exercises, r.exercise] }));
    toast('Created ' + r.exercise.name);
    pick(r.exercise);
  };
  return (
    <Sheet open={open} onClose={close} title={guide ? guide.name : custom ? 'Custom exercise' : 'Add exercise'} footer={
      guide ? <div className="flex gap-2"><Button variant="ghost" onClick={() => setGuide(null)}>Back</Button><Button variant="primary" className="flex-1" onClick={() => pick(guide)}><Plus size={18} aria-hidden="true" />Add to workout</Button></div>
      : custom ? <div className="flex gap-2"><Button variant="ghost" onClick={() => setCustom(null)}>Back</Button><Button variant="primary" className="flex-1" disabled={!custom.name.trim()} onClick={create}>Create and add</Button></div>
      : undefined
    }>
      {guide ? <ExerciseGuideBody ex={guide} /> : custom ? (
        <>
          <label className="flex flex-col gap-1.5 text-[13px] text-muted">Name<input className={inputCls} value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} placeholder="e.g. One-arm lock-offs" /></label>
          <label className="flex flex-col gap-1.5 text-[13px] text-muted">How to do it (optional)
            <textarea className={cx(inputCls, 'resize-none')} rows={3} maxLength={400} value={custom.about} onChange={(e) => setCustom({ ...custom, about: e.target.value })} placeholder="Set-up, movement, what to watch for" />
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] text-muted">Category
            <select className={inputCls} value={custom.category} onChange={(e) => setCustom({ ...custom, category: e.target.value as ExerciseCategory })}>{Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] text-muted">What you track
            <select className={inputCls} value={custom.kind} onChange={(e) => setCustom({ ...custom, kind: e.target.value as ExerciseKind })}>{Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] text-muted">Rest between sets (seconds)<input type="number" min={0} max={900} className={inputCls} value={custom.rest} onChange={(e) => setCustom({ ...custom, rest: Math.max(0, Math.min(900, Number(e.target.value) || 0)) })} /></label>
        </>
      ) : (
        <>
          <label className="relative block"><span className="sr-only">Search exercises</span><Search size={18} className="pointer-events-none absolute left-3.5 top-[15px] text-muted" aria-hidden="true" /><input type="search" className={cx(inputCls, 'pl-10')} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search exercises" /></label>
          <p className="m-0 text-xs text-muted">Tap an exercise to see how it’s done, or + to add it straight away.</p>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {lib.map((e) => (
              <li key={e.id} className="flex items-center gap-1 rounded-2xl border border-line bg-bg p-1.5">
                <button type="button" onClick={() => setGuide(e)} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 text-left">
                  <ExerciseThumb id={e.id} size={60} />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <b className="text-[15px] leading-tight">{e.name}</b>
                    {about(e) && <span className="text-[13px] leading-snug text-muted">{about(e)}</span>}
                    <span className="text-[11px] text-muted">{CATEGORY_LABEL[e.category]}{e.custom ? ' · custom' : ''}</span>
                  </span>
                </button>
                <IconButton type="button" label={'Add ' + e.name} onClick={() => pick(e)} className="text-route"><Plus size={20} aria-hidden="true" /></IconButton>
              </li>
            ))}
          </ul>
          {lib.length === 0 && <p className="m-0 text-sm text-muted">Nothing called “{q.trim()}”. Create it below.</p>}
          <Button variant="secondary" onClick={() => setCustom({ name: q.trim(), category: 'fingers', kind: 'weight_reps', rest: 120, about: '' })}>Create custom exercise</Button>
        </>
      )}
    </Sheet>
  );
}

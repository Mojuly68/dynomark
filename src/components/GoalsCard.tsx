import { useEffect, useMemo, useState } from 'react';
import { Check, Plus, Target, Trash2 } from 'lucide-react';
import { useStore } from '../store/Store';
import { useToast } from './Toast';
import { Bar, Button, Card, Chip, H2, IconButton, Segmented, Sheet, cx, inputCls } from './ui';
import { activeGoals, defaultBy, goalView, markReached, suggestGoals, type GoalIdea } from '../lib/goals';
import { gradeIndex, gradeOptions, isSend } from '../lib/grades';
import { dayKey } from '../lib/dates';
import { haptic } from '../lib/native';
import { uid } from '../store/actions';
import type { ClimbType, Goal } from '../types';

/** Marks goals as reached as soon as the log shows it. Mount once. */
export function useGoals() {
  const { data, update } = useStore();
  const toast = useToast();
  useEffect(() => {
    const r = markReached(data);
    if (!r.reached.length) return;
    update((d) => markReached(d).data);
    void haptic('success');
    toast('Goal reached: ' + goalView(r.reached[0], data).title);
  }, [data, update, toast]);
}

export function GoalsCard() {
  const { data, update } = useStore();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [all, setAll] = useState(false);
  // Ideas show while there is no goal to work on. After the first one is added, the rest of that list stays for this visit
  // so a second can follow, but no new ideas take the place of the ones added.
  const [kept, setKept] = useState<string[] | null>(null);
  const active = activeGoals(data), done = (data.goals ?? []).filter((g) => g.doneAt).sort((a, b) => b.doneAt!.localeCompare(a.doneAt!));
  const found = useMemo(() => suggestGoals(data), [data]);
  const ideas = active.length === 0 ? found : kept ? found.filter((i) => kept.includes(i.key)) : [];
  const showIdeas = ideas.length > 0;
  const remove = (g: Goal) => { update((d) => ({ ...d, goals: (d.goals ?? []).filter((x) => x.id !== g.id) })); toast('Goal removed', { label: 'Undo', onClick: () => update((d) => ({ ...d, goals: [...(d.goals ?? []), g] })) }); };
  const addIdea = (i: GoalIdea) => {
    const g: Goal = { ...i.goal, id: uid('goal'), createdAt: new Date().toISOString() };
    update((d) => ({ ...d, goals: [...(d.goals ?? []), g] }));
    setKept((k) => (k && active.length ? k : found.map((x) => x.key)));
    void haptic('light');
    toast('Goal added', { label: 'Undo', onClick: () => update((d) => ({ ...d, goals: (d.goals ?? []).filter((x) => x.id !== g.id) })) });
  };
  const row = (g: Goal) => {
    const v = goalView(g, data);
    return (
      <li key={g.id} className="flex items-center gap-2 border-t border-surface-2 pt-2.5 first:border-0 first:pt-0">
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex items-center gap-2 text-sm font-semibold">{g.doneAt && <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-accent-ink"><Check size={13} strokeWidth={3} aria-hidden="true" /></span>}<span className="min-w-0">{v.title}</span></span>
          {!g.doneAt && <Bar value={v.pct} tone={g.type === 'boulder' ? 'boulder' : 'route'} className="h-2" />}
          <span className={cx('text-xs', v.overdue ? 'text-boulder' : 'text-muted')}>{v.detail}</span>
        </span>
        <IconButton label={'Remove goal: ' + v.title} className="bg-transparent text-muted" onClick={() => remove(g)}><Trash2 size={16} aria-hidden="true" /></IconButton>
      </li>
    );
  };
  return (
    <Card className="flex flex-col gap-3">
      <H2 right={<button type="button" onClick={() => setAdding(true)} className="inline-flex min-h-9 items-center gap-1 text-[13px] font-semibold text-route"><Plus size={15} aria-hidden="true" />Add a goal</button>}>Goals</H2>
      {active.length === 0 && done.length === 0 && !showIdeas && <p className="m-0 flex items-center gap-2.5 text-sm text-muted"><Target size={18} className="shrink-0" aria-hidden="true" />A grade, a project, a number of sends, or sessions a week. Progress fills in from your log.</p>}
      {active.length > 0 && <ul className="m-0 flex list-none flex-col gap-2.5 p-0">{active.map(row)}</ul>}
      {showIdeas && (
        <div className="flex flex-col gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-muted"><Target size={14} className="shrink-0" aria-hidden="true" />{active.length ? 'More from your log' : 'Suggested from your log'}</span>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {ideas.map((i) => (
              <li key={i.key} className="flex items-center gap-3 rounded-2xl bg-surface-2 py-2 pl-3.5 pr-2">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5"><b className="text-sm">{i.title}</b><span className="text-xs text-muted">{i.why}</span></span>
                <Button size="sm" variant="ghost" className="shrink-0 gap-1" aria-label={'Add goal: ' + i.title} onClick={() => addIdea(i)}><Plus size={15} aria-hidden="true" />Add</Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {done.length > 0 && <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="self-start text-[13px] font-semibold text-muted">{all ? 'Hide' : 'Show'} reached goals ({done.length})</button>}
      {all && <ul className="m-0 flex list-none flex-col gap-2.5 p-0">{done.map(row)}</ul>}
      {adding && <AddGoal onClose={() => setAdding(false)} />}
    </Card>
  );
}

function AddGoal({ onClose }: { onClose: () => void }) {
  const { data, update } = useStore();
  const projects = data.projects.filter((p) => p.status === 'active');
  const [kind, setKind] = useState<Goal['kind']>('grade');
  const [type, setType] = useState<ClimbType>('boulder');
  // One above the best send of the past year, so the first suggestion is a step up.
  const next = (t: ClimbType) => { const o = gradeOptions(t), year = Date.now() - 365 * 86400000, s = data.climbs.filter((c) => c.type === t && isSend(c.outcome) && !c.warmup && c.gradeIdx != null && Date.parse(c.at) > year).map((c) => Math.round(c.gradeIdx!)), w = s.length ? Math.max(...s) : null; const i = w == null ? 2 : o.findIndex((x) => (gradeIndex(t, x.value) ?? 0) > w); return (o[i < 0 ? o.length - 1 : i] ?? o[0]).value; };
  const [grade, setGrade] = useState(() => next('boulder'));
  const [n, setN] = useState('100');
  const [perWeek, setPerWeek] = useState('2');
  const [pid, setPid] = useState(projects[0]?.id ?? '');
  const [dated, setDated] = useState(true);
  const [by, setBy] = useState(defaultBy());
  const [err, setErr] = useState('');
  const save = () => {
    const base = { id: uid('goal'), createdAt: new Date().toISOString(), by: kind !== 'weekly' && dated ? by : undefined };
    if (base.by && (!/^\d{4}-\d{2}-\d{2}$/.test(base.by) || base.by < dayKey(new Date()))) { setErr('Choose a date from today on.'); return; }
    let g: Goal;
    if (kind === 'grade') g = { ...base, kind, type, idx: Math.round(gradeIndex(type, grade) ?? 0) };
    else if (kind === 'project') { const p = projects.find((x) => x.id === pid); if (!p) { setErr('Choose a project.'); return; } g = { ...base, kind, projectId: p.id, name: p.name, type: p.type }; }
    else if (kind === 'sends') { const v = parseInt(n, 10); if (!(v >= 1 && v <= 100000)) { setErr('Enter how many sends.'); return; } g = { ...base, kind, target: v }; }
    else g = { ...base, kind, target: Number(perWeek) };
    update((d) => ({ ...d, goals: [...(d.goals ?? []), g] }));
    onClose();
  };
  return (
    <Sheet open onClose={onClose} title="Add a goal" footer={<Button variant="primary" className="w-full" onClick={save}>Add goal</Button>}>
      <div role="group" aria-label="Kind of goal" className="flex flex-wrap gap-2">
        {([['grade', 'Send a grade'], ['project', 'Send a project'], ['sends', 'Number of sends'], ['weekly', 'Sessions a week']] as [Goal['kind'], string][]).filter(([k]) => k !== 'project' || projects.length).map(([k, l]) => <Chip key={k} selected={kind === k} onClick={() => { setKind(k); setErr(''); }}>{l}</Chip>)}
      </div>
      {kind === 'grade' && (
        <>
          <Segmented label="Climbing type" value={type} onChange={(t) => { setType(t); setGrade(next(t)); }} options={[{ value: 'boulder', label: 'Boulder' }, { value: 'route', label: 'Route' }]} />
          <label className="flex flex-col gap-1.5 text-[13px] text-muted">Grade<select className={inputCls} value={grade} onChange={(e) => setGrade(e.target.value)}>{gradeOptions(type).map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}</select></label>
        </>
      )}
      {kind === 'project' && <label className="flex flex-col gap-1.5 text-[13px] text-muted">Project<select className={inputCls} value={pid} onChange={(e) => setPid(e.target.value)}>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
      {kind === 'sends' && <label className="flex flex-col gap-1.5 text-[13px] text-muted">How many sends, from today<input className={inputCls} inputMode="numeric" value={n} onChange={(e) => setN(e.target.value.replace(/\D/g, ''))} /></label>}
      {kind === 'weekly' && <Segmented label="Sessions a week" value={perWeek} onChange={setPerWeek} options={['1', '2', '3', '4', '5'].map((v) => ({ value: v, label: v }))} />}
      {kind !== 'weekly' && (
        <div className="flex flex-col gap-2">
          <Segmented label="Deadline" value={dated ? 'y' : 'n'} onChange={(v) => setDated(v === 'y')} options={[{ value: 'y', label: 'By a date' }, { value: 'n', label: 'No date' }]} />
          {dated && <input aria-label="Date" type="date" className={inputCls} min={dayKey(new Date())} value={by} onChange={(e) => setBy(e.target.value)} />}
        </div>
      )}
      {err && <p role="alert" className="m-0 text-sm text-danger">{err}</p>}
    </Sheet>
  );
}

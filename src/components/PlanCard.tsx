import { useMemo, useState } from 'react';
import { Check, ChevronDown, ListChecks, Minus, Plus } from 'lucide-react';
import { useStore } from '../store/Store';
import { Button, Chip, IconButton, Segmented, Sheet, cx } from './ui';
import { PLAN_KINDS, buildPlan, itemLabel, planLabel, planProgress, planTotal } from '../lib/plans';
import { maxGradeIdx, workingGrade } from '../lib/warmup';
import { gradeLabel, gradeLabelStd } from '../lib/grades';
import { setSessionPlan, startSession } from '../store/actions';
import type { Climb, ClimbType, PlanItem, PlanKind, Project } from '../types';

/** Today's plan on the Log screen: pick one, then tap a step to fill it in. */
export function PlanCard({ type, gymId, sessionId, sessionClimbs, onPick }: { type: ClimbType; gymId: string | null; sessionId?: string; sessionClimbs: Climb[]; onPick: (type: ClimbType, p: { grade?: string; project?: Project; warmup: boolean }) => void }) {
  const { data, update } = useStore();
  const [choosing, setChoosing] = useState(false);
  const [open, setOpen] = useState(true);
  const plan = sessionId ? data.sessions.find((s) => s.id === sessionId)?.plan : undefined;
  const done = useMemo(() => (plan ? planProgress(plan, sessionClimbs) : null), [plan, sessionClimbs]);
  const chooser = choosing && <Chooser type={type} gymId={gymId} hasPlan={!!plan} onClose={() => setChoosing(false)} onUse={(p) => {
    update((d) => { const s = sessionId && d.sessions.some((x) => x.id === sessionId) ? d : startSession(d, gymId!); return setSessionPlan(s, sessionId ?? s.activeSessionId!, p); });
    setChoosing(false); setOpen(true);
  }} />;
  if (!plan || !done) {
    if (!gymId) return null;
    return (
      <>
        <button type="button" onClick={() => setChoosing(true)} className="flex min-h-12 items-center gap-2.5 rounded-2xl border border-dashed border-line px-3.5 text-left text-sm"><ListChecks size={18} className="text-route" aria-hidden="true" /><span className="flex-1 font-semibold">Plan this session</span><span className="text-xs text-muted">From your own grades</span></button>
        {chooser}
      </>
    );
  }
  const total = planTotal(plan), n = plan.items.reduce((s, i) => s + done.get(i.id)!, 0);
  const proj = (i: PlanItem) => data.projects.find((p) => p.id === i.projectId);
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3.5" aria-label="Session plan">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex items-center gap-2.5 text-left">
        <ListChecks size={18} className={plan.type === 'boulder' ? 'text-boulder' : 'text-route'} aria-hidden="true" />
        <span className="flex flex-1 flex-col"><b className="text-[15px]">{planLabel(plan.kind)}</b><span className="text-xs text-muted">{n >= total ? 'Plan done. Anything more is extra.' : n + ' of ' + total + ' done · tap a step to fill it in'}</span></span>
        <ChevronDown size={18} className={cx('transition-transform', open && 'rotate-180')} aria-hidden="true" />
      </button>
      {open && (
        <>
          <ul className="anim-fade m-0 flex list-none flex-col gap-2 p-0">
            {plan.items.map((i) => {
              const k = done.get(i.id)!, full = k >= i.count, p = proj(i);
              const label = itemLabel(i, plan.type, p?.name);
              return (
                <li key={i.id}>
                  <button type="button" onClick={() => onPick(plan.type, { grade: i.match === 'project' ? undefined : gradeLabelStd(plan.type, i.idx), project: p, warmup: !!i.warmup })} aria-label={label + ', ' + k + ' of ' + i.count + ' done. Fill in'} className={cx('flex min-h-12 w-full items-center gap-3 rounded-[14px] border border-line px-3.5 text-left', full ? 'bg-surface-2 text-muted' : 'bg-bg')}>
                    <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-full border', full ? 'border-accent bg-accent text-accent-ink' : 'border-line')}>{full && <Check size={14} strokeWidth={3} aria-hidden="true" />}</span>
                    <span className="flex min-w-0 flex-1 flex-col py-1.5"><b className={cx('truncate text-[15px]', i.match !== 'project' && 'font-mono')}>{label}</b>{i.note && <span className="text-xs text-muted">{i.note}</span>}</span>
                    <span className="font-mono text-[13px] text-muted">{k}/{i.count}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="flex gap-2"><Button type="button" size="sm" variant="ghost" onClick={() => setChoosing(true)}>Change plan</Button><Button type="button" size="sm" variant="ghost" onClick={() => update((d) => setSessionPlan(d, sessionId!, undefined))}>Remove</Button></div>
        </>
      )}
      {chooser}
    </section>
  );
}

function Chooser({ type: initial, gymId, hasPlan, onClose, onUse }: { type: ClimbType; gymId: string | null; hasPlan: boolean; onClose: () => void; onUse: (p: ReturnType<typeof buildPlan>) => void }) {
  const { data } = useStore();
  const [type, setType] = useState<ClimbType>(initial);
  const [kind, setKind] = useState<PlanKind>('volume');
  const [shift, setShift] = useState(0);
  const projects = data.projects.filter((p) => p.status === 'active' && p.gymId === gymId && p.type === type);
  const [pid, setPid] = useState<string | null>(null);
  const own = useMemo(() => workingGrade(data.climbs, type), [data.climbs, type]);
  const base = Math.max(0, Math.min(maxGradeIdx(type), (own ?? (type === 'boulder' ? 1 : 5)) + shift));
  const project = kind === 'project' ? projects.find((p) => p.id === pid) ?? projects[0] : undefined;
  const plan = buildPlan(kind, type, base, project);
  return (
    <Sheet open onClose={onClose} title="Plan this session" footer={<Button type="button" variant="primary" className="w-full" onClick={() => onUse(plan)}>{hasPlan ? 'Use this plan instead' : 'Use this plan'}</Button>}>
      <Segmented label="Climbing type" value={type} onChange={(t) => { setType(t); setShift(0); setPid(null); }} options={[{ value: 'route', label: 'Routes' }, { value: 'boulder', label: 'Bouldering' }]} />
      <div role="group" aria-label="Kind of session" className="flex flex-col gap-2">
        {PLAN_KINDS.map((k) => <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => setKind(k.id)} className={cx('flex min-h-14 flex-col justify-center rounded-2xl border px-3.5 py-2 text-left', kind === k.id ? (type === 'boulder' ? 'border-orange bg-orange text-accent-ink' : 'border-accent bg-accent text-accent-ink') : 'border-line bg-bg')}><b className="text-[15px]">{k.label}</b><span className="text-xs opacity-80">{k.note}</span></button>)}
      </div>
      {kind === 'project' && projects.length > 1 && <div role="group" aria-label="Project" className="flex flex-wrap gap-2">{projects.map((p) => <Chip key={p.id} accent={type} selected={project?.id === p.id} onClick={() => setPid(p.id)}>{p.name}</Chip>)}</div>}
      {kind === 'project' && !projects.length && <p className="m-0 text-xs text-muted">No active {type} project at this gym, so the plan uses one grade above yours.</p>}
      <div className="flex items-center gap-2 text-xs text-muted">
        <span className="flex-1">{own == null ? 'No ' + type + ' sends logged yet. Starting from ' : 'Your working grade lately: '}<b className="text-ink">{gradeLabel(type, base)}</b>{own != null && shift === 0 ? '' : ' (adjusted)'}</span>
        <IconButton type="button" label="Lower grade" className="h-10 w-10" disabled={base <= 0} onClick={() => setShift(shift - 1)}><Minus size={16} aria-hidden="true" /></IconButton>
        <IconButton type="button" label="Raise grade" className="h-10 w-10" disabled={base >= maxGradeIdx(type)} onClick={() => setShift(shift + 1)}><Plus size={16} aria-hidden="true" /></IconButton>
      </div>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm">
        {plan.items.map((i) => <li key={i.id} className="flex items-baseline gap-3 border-t border-surface-2 pt-1.5"><b className="min-w-24 font-mono">{itemLabel(i, type, project?.name)}</b><span className="flex-1 text-xs text-muted">{i.note}</span><span className="font-mono text-xs">×{i.count}</span></li>)}
      </ul>
      <p className="m-0 text-xs text-muted">A suggestion from your log, not coaching. Skip or change anything.</p>
    </Sheet>
  );
}

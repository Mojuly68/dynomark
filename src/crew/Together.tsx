import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarPlus, Check, Mountain, Plus, Trash2 } from 'lucide-react';
import { useCrew } from './CrewProvider';
import { CrewAvatar, displayName } from './ui';
import { CHALLENGES, type ChallengeKind, type CrewChallenge, type CrewPlan, type Person } from './types';
import { GymPicker } from '../components/GymPicker';
import { Bar, Button, IconButton, Segmented, Sheet, cx, inputCls } from '../components/ui';
import { useToast } from '../components/Toast';
import { useStore } from '../store/Store';
import { metresBetween } from '../lib/metres';
import { addDays, dayKey, fmtDayYear, fmtTime, toLocalInput } from '../lib/dates';

/** Feed sections: who's climbing when, and the team challenge. Hidden when the server doesn't offer them. */
export function Together({ friends }: { friends: Person[] }) {
  return <><Plans friends={friends} /><Challenges friends={friends} /></>;
}

const dayWord = (iso: string) => { const k = dayKey(iso), now = new Date(); return k === dayKey(now) ? 'Today' : k === dayKey(addDays(now, 1)) ? 'Tomorrow' : new Date(iso).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'short' }); };
const box = 'flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-4';

function Plans({ friends }: { friends: Person[] }) {
  const crew = useCrew()!;
  const toast = useToast();
  const { data, gymById } = useStore();
  const [plans, setPlans] = useState<CrewPlan[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [gymId, setGymId] = useState<string | null>(data.settings.currentGymId);
  const soon = () => { const d = new Date(); d.setHours(d.getHours() + 1, 0, 0, 0); return toLocalInput(d); };
  const [at, setAt] = useState(soon);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { try { setPlans(await crew.api!.plans()); } catch { /* keep what's shown */ } }, [crew.api]);
  useEffect(() => { void load(); }, [load]);
  if (plans === null) return null;
  const muted = crew.local.muted;
  const shown = plans.filter((p) => !muted.includes(p.author.id));
  const run = async (fn: () => Promise<void>, ok?: string) => { setBusy(true); try { await fn(); if (ok) toast(ok); await load(); return true; } catch { toast('That didn’t go through. Try again.'); return false; } finally { setBusy(false); } };
  const add = async () => {
    const gym = gymById(gymId)?.name, t = new Date(at);
    if (!gym) { toast('Choose the gym'); return; }
    if (Number.isNaN(t.getTime()) || t.getTime() < Date.now() - 3600000 || t.getTime() > Date.now() + 14 * 86400000) { toast('Pick a time in the next two weeks'); return; }
    if (plans.filter((p) => p.author.id === crew.me?.id).length >= 5) { toast('You have five plans already. Remove one first.'); return; }
    if (await run(() => crew.api!.addPlan(gym, t.toISOString()), 'Your friends can see it')) setAdding(false);
  };
  return (
    <section className={box} aria-labelledby="crew-plans">
      <div className="flex items-center justify-between gap-2"><h2 id="crew-plans" className="m-0 font-display text-lg font-black">Climbing soon</h2><Button size="sm" variant="ghost" onClick={() => { setAt(soon()); setAdding(true); }}><CalendarPlus size={16} aria-hidden="true" />I’m going</Button></div>
      {shown.length === 0 && <p className="m-0 text-sm text-muted">Tell your friends when you’re at the gym. They can say “I’m in” with one tap, and it disappears that night.</p>}
      {shown.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {shown.map((p) => {
            const mine = p.author.id === crew.me?.id, me = p.joined.some((j) => j.id === crew.me?.id);
            const names = p.joined.filter((j) => j.id !== crew.me?.id).map(displayName);
            return (
              <li key={p.id} className="flex items-center gap-3">
                <CrewAvatar p={p.author} size={44} me={mine} />
                <span className="flex min-w-0 flex-1 flex-col"><b className="truncate text-[15px]">{mine ? 'You' : displayName(p.author)}</b><span className="text-[13px] leading-snug">{dayWord(p.at)}, {fmtTime(p.at)} · {p.gym}</span>{(me || names.length > 0) && <span className="text-xs text-muted">In: {[me ? 'you' : '', ...names].filter(Boolean).join(', ')}</span>}</span>
                {mine ? <IconButton label="Remove plan" disabled={busy} onClick={() => void run(() => crew.api!.removePlan(p.id), 'Plan removed')}><Trash2 size={17} aria-hidden="true" /></IconButton>
                  : <Button size="sm" variant={me ? 'secondary' : 'primary'} aria-pressed={me} disabled={busy} onClick={() => void run(() => crew.api!.joinPlan(p.id, !me))}>{me && <Check size={15} strokeWidth={3} aria-hidden="true" />}I’m in</Button>}
              </li>
            );
          })}
        </ul>
      )}
      <Sheet open={adding} onClose={() => setAdding(false)} title="When are you climbing?" footer={<Button variant="primary" className="w-full" disabled={busy} onClick={() => void add()}>{busy ? 'Saving…' : 'Tell my friends'}</Button>}>
        <GymPicker compact value={gymId} onChange={setGymId} />
        <label className="flex flex-col gap-1.5 text-[13px] text-muted">Day and time<input type="datetime-local" className={inputCls} value={at} min={toLocalInput(new Date())} max={toLocalInput(addDays(new Date(), 14))} onChange={(e) => setAt(e.target.value)} /></label>
        <p className="m-0 text-xs text-muted">{friends.length ? 'All ' + friends.length + ' of your friends can see' : 'Friends you add can see'} where you’ll be and when. No one else can. It’s hidden 6 hours after that time, then deleted.</p>
      </Sheet>
    </section>
  );
}

function Challenges({ friends }: { friends: Person[] }) {
  const crew = useCrew()!;
  const toast = useToast();
  const { data } = useStore();
  const [list, setList] = useState<CrewChallenge[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<ChallengeKind>('eiffel');
  const [days, setDays] = useState('30');
  const [busy, setBusy] = useState(false);
  const feet = data.settings.units === 'lb';
  const len = (m: number) => (feet ? Math.round(m * 3.28084).toLocaleString() + ' ft' : Math.round(m).toLocaleString() + ' m');
  const load = useCallback(async () => { try { setList(await crew.api!.challenges()); } catch { /* keep what's shown */ } }, [crew.api]);
  useEffect(() => { void load(); }, [load]);

  // Your own part comes from your log; only the total is sent, and only for challenges you joined.
  const due = useMemo(() => (list ?? []).filter((c) => c.joined && Date.parse(c.ends) > Date.now() - 86400000).map((c) => ({ c, m: data.user.isDemo && crew.mode === 'live' ? c.mine : metresBetween(data, c.starts, c.ends) })).filter((x) => x.m !== x.c.mine), [list, data, crew.mode]);
  useEffect(() => {
    if (!due.length) return;
    let on = true;
    void (async () => { try { for (const x of due) await crew.api!.setMetres(x.c.id, x.m); if (on) setList((l) => l && l.map((c) => { const x = due.find((y) => y.c.id === c.id); return x ? { ...c, total: c.total - c.mine + x.m, mine: x.m } : c; })); } catch { /* next time */ } })();
    return () => { on = false; };
  }, [due, crew.api]);

  if (list === null) return null;
  const run = async (fn: () => Promise<void>, ok?: string) => { setBusy(true); try { await fn(); if (ok) toast(ok); await load(); return true; } catch (e) { toast(/too many/.test(String((e as Error)?.message)) ? 'You have two challenges running already.' : 'That didn’t go through. Try again.'); return false; } finally { setBusy(false); } };
  return (
    <section className={box} aria-labelledby="crew-ch">
      <div className="flex items-center justify-between gap-2"><h2 id="crew-ch" className="m-0 font-display text-lg font-black">Climb it together</h2><Button size="sm" variant="ghost" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />Start one</Button></div>
      {list.length === 0 && <p className="m-0 flex items-center gap-2.5 text-sm text-muted"><Mountain size={20} className="shrink-0" aria-hidden="true" />Add up your crew’s wall height until you’ve climbed the Eiffel Tower, or Everest.</p>}
      {list.map((c) => {
        const info = CHALLENGES.find((x) => x.id === c.kind)!, over = Date.parse(c.ends) < Date.now(), done = c.total >= info.metres;
        const who = c.friends.map((id) => friends.find((f) => f.id === id)).filter((f): f is Person => !!f);
        const owner = c.owner === crew.me?.id ? 'You' : displayName(friends.find((f) => f.id === c.owner) ?? { id: '', username: 'a friend' });
        return (
          <article key={c.id} className="flex flex-col gap-2.5 rounded-2xl bg-surface-2 p-3.5">
            <div className="flex items-baseline justify-between gap-2"><b className="text-[15px]">{info.label}</b><span className="text-xs text-muted">{done ? 'Done' : over ? 'Finished' : 'until ' + fmtDayYear(c.ends)}</span></div>
            <span className="font-display text-[26px] font-black leading-none">{len(c.total)}<span className="text-base text-muted"> of {len(info.metres)}</span></span>
            <Bar value={(c.total / info.metres) * 100} className="h-2.5 bg-bg" />
            <span className="text-xs text-muted">{c.members === 1 ? '1 climber' : c.members + ' climbers'} · started by {owner === 'You' ? 'you' : owner}{c.joined ? ' · your part ' + len(c.mine) : ''}</span>
            <div className="flex items-center justify-between gap-2">
              <span className="flex -space-x-2">{who.slice(0, 5).map((f) => <CrewAvatar key={f.id} p={f} size={32} />)}</span>
              {c.joined ? <Button size="sm" variant="ghost" disabled={busy} onClick={() => void run(() => crew.api!.leaveChallenge(c.id), c.owner === crew.me?.id ? 'Challenge ended' : 'You left the challenge')}>{c.owner === crew.me?.id ? 'End it' : 'Leave'}</Button> : !over && <Button size="sm" variant="primary" disabled={busy} onClick={() => void run(() => crew.api!.joinChallenge(c.id), 'You’re in')}>Join</Button>}
            </div>
          </article>
        );
      })}
      {list.some((c) => c.joined) && <p className="m-0 text-xs text-muted">Height comes from your sends since the challenge started: 4 m a boulder and 12 m a route, or your gym’s wall height if you set it. Only your total is shared, and the app never shows who climbed how much.</p>}
      <Sheet open={adding} onClose={() => setAdding(false)} title="Climb it together" footer={<Button variant="primary" className="w-full" disabled={busy} onClick={() => void run(async () => { await crew.api!.startChallenge(kind, Number(days)); }, 'Started. Your friends can join.').then((ok) => { if (ok) setAdding(false); })}>{busy ? 'Starting…' : 'Start challenge'}</Button>}>
        <div role="group" aria-label="Challenge" className="flex flex-col gap-2">
          {CHALLENGES.map((c) => <button key={c.id} type="button" aria-pressed={kind === c.id} onClick={() => setKind(c.id)} className={cx('flex min-h-14 items-center justify-between rounded-2xl border px-3.5 text-left', kind === c.id ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-bg')}><b className="text-[15px]">{c.label}</b><span className="font-mono text-[13px] opacity-80">{len(c.metres)}</span></button>)}
        </div>
        <Segmented label="Length" value={days} onChange={setDays} options={[{ value: '14', label: '2 weeks' }, { value: '30', label: '30 days' }, { value: '60', label: '60 days' }]} />
        <p className="m-0 text-xs text-muted">Friends see it and choose to join. Everyone sees the team’s total and their own part.</p>
      </Sheet>
    </section>
  );
}

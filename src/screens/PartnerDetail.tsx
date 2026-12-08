// One climber's partner profile, as far as they let me see it, with how we fit and what I can do:
// connect (with a fixed intro line), invite to climb (crew only), save, report, block.
import { useEffect, useState } from 'react';
import { ArrowLeft, BadgeCheck, Bookmark, CalendarPlus, MoreHorizontal, UserPlus } from 'lucide-react';
import { useCrew } from '../crew/CrewProvider';
import { BlockReasons } from '../crew/BlockReasons';
import { CrewAvatar, DemoNote } from '../crew/ui';
import { Bar, Button, Empty, IconButton, Sheet, cx, inputCls } from '../components/ui';
import { useToast } from '../components/Toast';
import { navigate } from '../lib/router';
import { useStore } from '../store/Store';
import { connect, usePartners } from '../partners/api';
import { usePro, useUpsell } from '../lib/pro';
import { WEIGHTS, match } from '../partners/match';
import {
  APPROACHES, DAYS, DISCIPLINES, DURATIONS, FREQUENCIES, GOALS, INTROS, INVITE_NOTES, LEVELS, LOG_STATS, NEEDS, PARTNER_KINDS, QUALS, ROPE_STYLES, SESSION_WAYS, STATUSES, TIMES,
  type Climber, type Discipline, type GymRef, type MatchPart, type PartnerProfile,
} from '../partners/model';
import { Pick, SafetyNote, SampleTag, Section, activeText, boulderText, nameOf, partnersChanged, placeText, routeText } from '../partners/ui';

const PART_LABEL: Record<MatchPart, string> = { grades: 'Grades', place: 'Gyms and distance', availability: 'Schedule', style: 'Climbing style', experience: 'Experience', goals: 'Goals' };
const REPORTS = ['Harassment', 'Inappropriate behaviour', 'Fake profile', 'Unsafe climbing behaviour', 'Spam', 'Something else'];
const label = <T extends string>(list: { id: T; label: string }[], id?: T) => list.find((x) => x.id === id)?.label;

export function PartnerDetail({ id }: { id: string }) {
  const crew = useCrew();
  const api = usePartners();
  const toast = useToast();
  const { data } = useStore();
  const { isPro } = usePro();
  const upsell = useUpsell();
  const [c, setC] = useState<Climber | null | undefined>(undefined);
  const [mine, setMine] = useState<PartnerProfile | null>(null);
  const [saved, setSaved] = useState(false);
  const [sheet, setSheet] = useState<null | 'connect' | 'invite' | 'menu' | 'report' | 'block'>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!api) return;
    let alive = true;
    Promise.all([api.climber(id), api.mine()]).then(([x, m]) => { if (alive) { setC(x); setMine(m); setSaved(api.saved().includes(id)); } }).catch(() => setC(null));
    return () => { alive = false; };
  }, [api, id]);

  if (!crew || crew.status !== 'ready') return <Empty title="Join Crew first" action={<Button variant="primary" onClick={() => navigate('/crew')}>Open Crew</Button>} />;
  if (!api || c === undefined) return <div role="status" className="py-16 text-center text-sm text-muted">Loading…</div>;
  if (!c) return <Empty title="Not available" body="This climber isn’t listed any more, or can’t be shown." action={<Button onClick={() => navigate('/crew/find')}>Back to Find partners</Button>} />;

  const p = c.p;
  const name = nameOf(c);
  const units = data.settings.units;
  const m = mine ? match(mine, p, c.km) : null;
  const refresh = async () => { setC(await api.climber(id)); partnersChanged(); };
  const act = async (f: () => Promise<void>, msg: string) => {
    setBusy(true);
    try { await f(); await refresh(); toast(msg); setSheet(null); }
    catch (e) { toast(e instanceof Error ? e.message : 'That didn’t go through. Try again.'); }
    finally { setBusy(false); }
  };
  const proAsk = () => upsell({ title: 'Connect and invite with Pro', body: 'Pro lets you send partner requests and invite your crew to climb. Accepting requests and answering invites you receive stays free.' });
  const hidden = (s: keyof PartnerProfile['show']) => p.show?.[s] === 'hidden' || (p.show?.[s] === 'crew' && c.relation !== 'friend');
  const checked = (q: string) => (p.belay as Record<string, string> | undefined)?.[q];

  return (
    <div className="flex flex-col gap-4 pb-6">
      <header className="flex items-center justify-between">
        <IconButton label="Back" onClick={() => (history.length > 1 ? history.back() : navigate('/crew/find'))}><ArrowLeft size={20} aria-hidden="true" /></IconButton>
        <IconButton label={'Options for ' + name} onClick={() => setSheet('menu')}><MoreHorizontal size={20} aria-hidden="true" /></IconButton>
      </header>
      {crew.mode === 'demo' && <DemoNote />}

      <section className="flex items-center gap-3.5">
        <CrewAvatar p={c} size={96} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h1 className="m-0 truncate font-display text-[24px] font-black">{name}</h1>
          <span className="truncate text-[13px] text-muted">@{c.username}{p.about?.pronouns ? ' · ' + p.about.pronouns : ''}</span>
          {placeText(c, units) && <span className="truncate text-[13px] text-muted">{placeText(c, units)}</span>}
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted">{activeText(c.activeDays)}{c.sample && <SampleTag />}</span>
        </span>
      </section>

      {p.availability?.status && <p className="m-0 flex items-center gap-2 text-sm font-semibold"><span aria-hidden="true" className={cx('h-2.5 w-2.5 rounded-full', p.availability.status === 'not-looking' ? 'bg-muted' : 'bg-accent')} />{label(STATUSES, p.availability.status)}</p>}

      <div className="flex gap-2">
        {c.relation === 'none' && <Button variant="primary" className="flex-1" onClick={() => (isPro ? setSheet('connect') : proAsk())}><UserPlus size={17} aria-hidden="true" />Connect</Button>}
        {c.relation === 'outgoing' && <Button className="flex-1" disabled>Request sent</Button>}
        {c.relation === 'incoming' && <>
          <Button variant="primary" className="flex-1" disabled={busy} onClick={() => void act(() => crew.api!.accept(c.id), name + ' is in your crew')}>Accept</Button>
          <Button disabled={busy} onClick={() => void act(async () => { await crew.api!.remove(c.id); await api.markRead(['req-' + c.id]); }, 'Request declined')}>Decline</Button>
        </>}
        {c.relation === 'friend' && <Button variant="primary" className="flex-1" onClick={() => (isPro ? setSheet('invite') : proAsk())}><CalendarPlus size={17} aria-hidden="true" />Invite to climb</Button>}
        <Button aria-pressed={saved} aria-label={saved ? 'Unsave' : 'Save'} onClick={() => { api.setSaved(c.id, !saved); setSaved(!saved); toast(saved ? 'Removed from saved' : 'Saved on this phone'); }}>
          <Bookmark size={17} aria-hidden="true" className={saved ? 'fill-current text-route' : ''} />
        </Button>
      </div>
      {c.relation === 'incoming' && c.intro != null && <p className="m-0 rounded-2xl border border-accent/40 bg-accent/10 px-3.5 py-2.5 text-sm">“{INTROS[c.intro]}”</p>}
      {c.relation === 'friend' && <a href={'#/crew/u/' + c.id} className="-mt-2 text-[13px] font-semibold">See {name}’s sessions in Crew</a>}

      {m && (
        <Section title="How you fit" right={<span className="font-display text-2xl font-black text-route">{m.pct}%</span>}>
          {m.limited && <p className="m-0 -mt-1 text-xs text-[#FFB199]">Limited information: one of you hasn’t filled in much yet.</p>}
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {(Object.keys(WEIGHTS) as MatchPart[]).map((k) => (
              <li key={k} className="flex flex-col gap-1">
                <span className="flex justify-between text-[13px]"><span>{PART_LABEL[k]}</span><span className="font-mono text-muted">{m.parts[k] == null ? 'not shared' : Math.round(m.parts[k]! * 100) + '%'}</span></span>
                <Bar value={(m.parts[k] ?? 0) * 100} tone={m.parts[k] == null ? 'ink' : 'route'} />
              </li>
            ))}
          </ul>
          {m.reasons.length > 0 && <p className="m-0 text-[13px] text-muted">{m.reasons.join(' · ')}</p>}
          <p className="m-0 text-[11px] text-muted">A guide from what you both shared, not a promise. Belay requirements are checked separately.</p>
        </Section>
      )}

      {p.about?.bio && <Section title="About"><p className="m-0 text-[15px] leading-relaxed">{p.about.bio}</p>{p.about.languages?.length ? <p className="m-0 text-xs text-muted">Speaks {p.about.languages.join(', ')}</p> : null}</Section>}

      {!hidden('grades') && (p.route?.comfy != null || p.boulder?.comfy != null) && (
        <Section title="Grades">
          <div className="grid grid-cols-2 gap-2">
            {p.route?.comfy != null && <Stat2 tone="text-route" v={routeText(p.route.comfy)} l="Routes, comfortable" />}
            {p.route?.redpoint != null && <Stat2 tone="text-route" v={routeText(p.route.redpoint)} l="Hardest redpoint" />}
            {p.route?.onsight != null && <Stat2 tone="text-route" v={routeText(p.route.onsight)} l="Hardest onsight" />}
            {p.boulder?.comfy != null && <Stat2 tone="text-boulder" v={boulderText(p.boulder.comfy)} l="Boulders, comfortable" />}
            {p.boulder?.top != null && <Stat2 tone="text-boulder" v={boulderText(p.boulder.top)} l="Hardest boulder" />}
            {p.boulder?.flash != null && <Stat2 tone="text-boulder" v={boulderText(p.boulder.flash)} l="Hardest flash" />}
          </div>
          {(p.route?.lo != null || p.boulder?.lo != null) && <p className="m-0 text-xs text-muted">Looking for partners around {[p.route?.lo != null ? routeText(p.route.lo) + '–' + routeText(p.route.hi ?? p.route.lo) : '', p.boulder?.lo != null ? boulderText(p.boulder.lo) + '–' + boulderText(p.boulder.hi ?? p.boulder.lo) : ''].filter(Boolean).join(' and ')}.</p>}
        </Section>
      )}

      {(p.disciplines?.length || p.experience) && (
        <Section title="Experience">
          <div className="flex flex-wrap gap-1.5">{(p.disciplines ?? []).map((d: Discipline) => <span key={d} className="rounded-lg bg-surface-2 px-2 py-1 text-xs font-semibold">{label(DISCIPLINES, d)}</span>)}</div>
          {p.experience && <p className="m-0 text-sm">{[p.experience.years != null ? p.experience.years + (p.experience.years === 1 ? ' year' : ' years') + ' climbing' : '', label(LEVELS, p.experience.level), p.experience.rope?.length ? 'Ropes: ' + p.experience.rope.map((r) => label(ROPE_STYLES, r)).join(', ') : ''].filter(Boolean).join(' · ')}</p>}
          {p.openness?.includes('beginners-ok') && <p className="m-0 text-[13px] text-muted">Happy to climb with beginners.</p>}
        </Section>
      )}

      <Section title="Belay and safety">
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {QUALS.filter((q) => checked(q.id)).map((q) => (
            <li key={q.id} className="flex items-center gap-2 text-sm">{checked(q.id) === 'gym' ? <BadgeCheck size={16} className="text-route" aria-hidden="true" /> : <span className="h-4 w-4" />}{q.label}<span className="text-xs text-muted">{checked(q.id) === 'gym' ? 'checked by a gym (their word)' : 'their word'}</span></li>
          ))}
          {!QUALS.some((q) => checked(q.id)) && <li className="text-sm text-muted">No belay skills listed.</li>}
        </ul>
        {p.needs?.length ? <p className="m-0 text-[13px] text-muted">Needs a partner with: {p.needs.map((n) => label(NEEDS, n)?.replace(/^Must have /, '')).join(', ')}.</p> : null}
        <SafetyNote />
      </Section>

      {!hidden('gyms') && p.gyms && (p.gyms.primary || p.gyms.secondary?.length || p.gyms.crags?.length) && (
        <Section title="Gyms">
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
            {p.gyms.primary && <li><b>{p.gyms.primary.name}</b> <span className="text-xs text-muted">main gym</span></li>}
            {p.gyms.secondary?.map((g) => <li key={g.id}>{g.name}</li>)}
            {p.gyms.willing?.length ? <li className="text-[13px] text-muted">Would visit: {p.gyms.willing.map((g) => g.name).join(', ')}</li> : null}
            {p.gyms.crags?.length ? <li className="text-[13px] text-muted">Outdoors: {p.gyms.crags.join(', ')}</li> : null}
          </ul>
        </Section>
      )}

      {!hidden('availability') && p.availability && (p.availability.days?.length || p.availability.times?.length) && (
        <Section title="Availability">
          <div className="flex flex-wrap gap-1.5">{DAYS.map((d) => <span key={d.id} className={cx('flex h-9 w-10 items-center justify-center rounded-lg text-xs font-bold', p.availability!.days.includes(d.id) ? 'bg-accent text-accent-ink' : 'bg-surface-2 text-muted')}>{d.short}</span>)}</div>
          <p className="m-0 text-sm">{[p.availability.times.map((t) => label(TIMES, t)).join(', '), label(DURATIONS, p.availability.duration), label(FREQUENCIES, p.availability.frequency)].filter(Boolean).join(' · ')}</p>
        </Section>
      )}

      {!hidden('goals') && p.goals && (p.goals.list?.length || p.goals.text) && (
        <Section title="Goals">
          <div className="flex flex-wrap gap-1.5">{p.goals.list.map((g) => <span key={g} className="rounded-lg bg-surface-2 px-2 py-1 text-xs font-semibold">{label(GOALS, g)}</span>)}</div>
          {p.goals.text && <p className="m-0 text-sm">{p.goals.text}</p>}
        </Section>
      )}

      {!hidden('style') && p.style && (p.style.approach?.length || p.style.partner?.length || p.style.session?.length) && (
        <Section title="How they like to climb">
          <p className="m-0 text-sm leading-relaxed">{[...p.style.approach.map((x) => label(APPROACHES, x)), ...p.style.session.map((x) => label(SESSION_WAYS, x))].filter(Boolean).join(' · ')}</p>
          {p.style.partner.length > 0 && <p className="m-0 text-[13px] text-muted">Looking for: {p.style.partner.map((x) => label(PARTNER_KINDS, x)?.toLowerCase()).join(', ')}</p>}
        </Section>
      )}

      {!hidden('log') && p.log && Object.keys(p.log.values ?? {}).length > 0 && (
        <Section title="From their DYNOMARK log">
          <div className="grid grid-cols-2 gap-2">
            {LOG_STATS.filter((s) => p.log!.values[s.id] != null).map((s) => {
              const v = p.log!.values[s.id]!;
              const t = s.id === 'topRoute' || s.id === 'recentRoute' ? routeText(v) : s.id === 'topBoulder' || s.id === 'recentBoulder' ? boulderText(v) : s.id === 'flashRate' ? v + '%' : String(v);
              return <Stat2 key={s.id} v={t} l={s.label} />;
            })}
          </div>
          {p.log.at && <p className="m-0 text-[11px] text-muted">Shared {new Date(p.log.at).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}. Logged by them, not verified.</p>}
        </Section>
      )}

      <Sheet open={sheet === 'connect'} onClose={() => setSheet(null)} title={'Connect with ' + name}>
        <ConnectBody busy={busy} onSend={(intro) => void act(() => connect(api, (x) => crew.api!.request(x), c.id, intro), 'Request sent to ' + name)} />
      </Sheet>
      <Sheet open={sheet === 'invite'} onClose={() => setSheet(null)} title={'Invite ' + name}>
        {sheet === 'invite' && <InviteBody c={c} mine={mine} busy={busy} onSend={(i) => void act(() => api.invite(c.id, i), 'Invite sent. Find it in Sessions.')} />}
      </Sheet>
      <Sheet open={sheet === 'menu'} onClose={() => setSheet(null)} title={name}>
        {c.relation === 'friend' && <Button variant="ghost" className="justify-start" disabled={busy} onClick={() => void act(() => crew.api!.remove(c.id), name + ' was removed from your crew')}>Remove from Crew</Button>}
        {c.relation === 'outgoing' && <Button variant="ghost" className="justify-start" disabled={busy} onClick={() => void act(() => crew.api!.remove(c.id), 'Request cancelled')}>Cancel my request</Button>}
        <Button variant="ghost" className="justify-start" onClick={() => setSheet('report')}>Report @{c.username}</Button>
        <Button variant="danger" className="justify-start" onClick={() => setSheet('block')}>Block @{c.username}</Button>
        <p className="m-0 text-xs text-muted">{name} isn’t told when you report, block or remove them.</p>
      </Sheet>
      <Sheet open={sheet === 'report'} onClose={() => setSheet(null)} title={'Report @' + c.username}>
        <p className="m-0 text-sm text-muted">What’s wrong? We review reports, and reported climbers can be removed from Find. If you’re in danger, contact local emergency services.</p>
        {REPORTS.map((r) => <Button key={r} variant="ghost" className="justify-start" disabled={busy} onClick={() => void act(() => crew.api!.report(c.id, 'Partners: ' + r), 'Thanks. We’ll look at it.')}>{r}</Button>)}
        <Button variant="danger" disabled={busy} onClick={() => setSheet('block')}>Block as well</Button>
      </Sheet>
      <Sheet open={sheet === 'block'} onClose={() => setSheet(null)} title={'Block @' + c.username}>
        <BlockReasons person={c} intro="Blocking removes them from your crew and requests, ends invites between you, and you stop seeing each other in Find. Tell us why (optional):" onDone={(msg) => { setSheet(null); toast(msg); partnersChanged(); navigate('/crew/find'); }} />
      </Sheet>
    </div>
  );
}

function Stat2({ v, l, tone }: { v: string; l: string; tone?: string }) {
  return <span className="flex flex-col gap-0.5 rounded-2xl bg-bg px-3 py-2.5"><b className={cx('font-display text-xl font-black leading-none', tone)}>{v}</b><span className="text-xs text-muted">{l}</span></span>;
}

function ConnectBody({ busy, onSend }: { busy: boolean; onSend: (intro: number | null) => void }) {
  const [intro, setIntro] = useState<number | null>(null);
  return (
    <>
      <p className="m-0 text-sm text-muted">Pick a line to send with your request (optional). There’s no chat: once you’re both in each other’s crew, you can invite each other to climb.</p>
      <div role="radiogroup" aria-label="Intro line" className="flex flex-col gap-2">
        {INTROS.map((t, i) => (
          <button key={i} type="button" role="radio" aria-checked={intro === i} onClick={() => setIntro(intro === i ? null : i)}
            className={cx('min-h-12 rounded-2xl border-2 px-3.5 py-2.5 text-left text-[15px]', intro === i ? 'border-accent bg-accent/10' : 'border-line bg-surface')}>{t}</button>
        ))}
      </div>
      <Button variant="primary" size="lg" disabled={busy} onClick={() => onSend(intro)}>{busy ? 'Sending…' : 'Send request'}</Button>
    </>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');
const localDate = (d: Date) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

function InviteBody({ c, mine, busy, onSend }: { c: Climber; mine: PartnerProfile | null; busy: boolean; onSend: (i: { gym: { id: string; name: string }; at: string; durationMin: number; discipline: Discipline; note?: number }) => void }) {
  const gyms: GymRef[] = [];
  const seen = new Set<string>();
  [mine?.gyms.primary, c.p.gyms?.primary, ...(mine?.gyms.secondary ?? []), ...(c.p.gyms?.secondary ?? []), ...(mine?.gyms.willing ?? [])].forEach((g) => { if (g && !seen.has(g.id)) { seen.add(g.id); gyms.push(g); } });
  const ds = [...new Set([...(c.p.disciplines ?? []), ...(mine?.disciplines ?? [])])].filter((d) => !DISCIPLINES.find((x) => x.id === d)?.outdoor);
  const tomorrow = new Date(Date.now() + 864e5);
  const [gym, setGym] = useState(gyms[0]?.id ?? '');
  const [day, setDay] = useState(localDate(tomorrow));
  const [time, setTime] = useState('18:00');
  const [dur, setDur] = useState('120');
  const [disc, setDisc] = useState<Discipline | undefined>(ds[0] ?? 'in-boulder');
  const [note, setNote] = useState<string | undefined>(undefined);
  const at = new Date(day + 'T' + time);
  const bad = !gym ? 'Pick a gym.' : isNaN(at.getTime()) ? 'Pick a date and time.' : at.getTime() < Date.now() ? 'Pick a time in the future.' : at.getTime() > Date.now() + 60 * 864e5 ? 'Pick a date in the next 60 days.' : !disc ? 'Pick what you’ll climb.' : null;
  if (!gyms.length) return <p className="m-0 text-sm text-muted">Add a main gym to your climber profile first, then invite from here.</p>;
  return (
    <>
      <div className="flex flex-col gap-1.5"><span className="text-[13px] font-semibold text-muted">Where</span><Pick required label="Gym" options={gyms.map((g) => ({ id: g.id, label: g.name }))} value={gym} onChange={(v) => setGym(v ?? gym)} /></div>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-muted">Day<input type="date" className={inputCls} value={day} min={localDate(new Date())} onChange={(e) => setDay(e.target.value)} /></label>
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-muted">Time<input type="time" className={inputCls} value={time} step={900} onChange={(e) => setTime(e.target.value)} /></label>
      </div>
      <div className="flex flex-col gap-1.5"><span className="text-[13px] font-semibold text-muted">How long</span><Pick required label="How long" options={[{ id: '60', label: '1 h' }, { id: '90', label: '1.5 h' }, { id: '120', label: '2 h' }, { id: '180', label: '3 h' }]} value={dur} onChange={(v) => setDur(v ?? dur)} /></div>
      <div className="flex flex-col gap-1.5"><span className="text-[13px] font-semibold text-muted">Climbing</span><Pick required label="Climbing" options={(ds.length ? ds : (['in-boulder', 'in-toprope', 'in-lead'] as Discipline[])).map((d) => ({ id: d, label: DISCIPLINES.find((x) => x.id === d)!.short }))} value={disc} onChange={setDisc} /></div>
      <div className="flex flex-col gap-1.5"><span className="text-[13px] font-semibold text-muted">Add a note (optional)</span><Pick label="Note" options={INVITE_NOTES.map((n, i) => ({ id: String(i), label: n }))} value={note} onChange={setNote} /></div>
      {bad && <p role="alert" className="m-0 text-sm text-[#FFB199]">{bad}</p>}
      <Button variant="primary" size="lg" disabled={busy || !!bad} onClick={() => onSend({ gym: { id: gym, name: gyms.find((g) => g.id === gym)!.name }, at: at.toISOString(), durationMin: Number(dur), discipline: disc!, note: note != null ? Number(note) : undefined })}>{busy ? 'Sending…' : 'Send invite'}</Button>
      <p className="m-0 text-xs text-muted">Invites happen at a gym. Plan outdoor days in person with people you know.</p>
    </>
  );
}

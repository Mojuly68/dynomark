// Pieces shared by the Find partners screens.
import { useEffect, useState, type ReactNode } from 'react';
import { BadgeCheck, CalendarDays, MapPin, UserSearch, Users } from 'lucide-react';
import { Chip, cx } from '../components/ui';
import { CrewAvatar, displayName } from '../crew/ui';
import { BOULDER_GRADES, ROUTE_GRADES, gradeLabel } from '../lib/grades';
import { fmtDistance } from '../lib/gymdir';
import { href } from '../lib/router';
import { usePartners, type PartnerApi } from './api';
import { ProBadge, usePro } from '../lib/pro';
import { APPROACHES, BANDS, DEFAULT_RADIUS_KM, bandOf, type Band, type Climber, type PartnerProfile } from './model';
import type { Match } from './match';

export const routeText = (i?: number) => (i == null ? '' : gradeLabel('route', i));
export const boulderText = (i?: number) => (i == null ? '' : gradeLabel('boulder', i));
export const nameOf = (c: Pick<Climber, 'id' | 'username' | 'firstName'>) => displayName({ id: c.id, username: c.username, firstName: c.firstName });

/** The two Crew tabs plus Sessions, at the top of each Crew screen when partners are on. */
export function CrewTabs({ at }: { at: 'crew' | 'find' | 'sessions' }) {
  const unread = useUnread();
  const fresh = useNewClimbers();
  const { isPro } = usePro();
  const tabs = [
    { id: 'crew', label: 'Crew', to: '/crew', Icon: Users },
    { id: 'find', label: 'Find partners', to: '/crew/find', Icon: UserSearch },
    { id: 'sessions', label: 'Sessions', to: '/crew/sessions', Icon: CalendarDays },
  ] as const;
  return (
    <nav aria-label="Crew" className="grid grid-cols-[1fr_1.45fr_1fr] gap-2 duo:grid-cols-[177px_250px_minmax(0,1fr)] duo:[&>:last-child]:ml-[33px]">
      {tabs.map(({ id, label, to, Icon }) => {
        const on = at === id;
        const find = id === 'find';
        return (
          <a key={id} href={href(to)} aria-current={on ? 'page' : undefined}
            className={cx(
              'relative flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-2xl border-2 px-2 text-[13px] font-extrabold leading-none no-underline transition-[transform,background-color,box-shadow] duration-200 active:scale-[0.97]',
              find
                ? on
                  ? 'border-accent bg-accent text-accent-ink'
                  : 'border-accent/70 bg-accent/10 text-accent'
                : on
                  ? 'border-ink bg-ink text-bg'
                  : 'border-line bg-surface-2 text-ink',
            )}>
            <Icon size={find ? 22 : 19} strokeWidth={2.4} aria-hidden />
            <span className="flex items-center whitespace-nowrap">
              {label}
              {find && !isPro && (on
                ? <span className="ml-1.5 inline-flex rounded-md bg-accent-ink px-1.5 py-px text-[10px] font-black tracking-[0.08em] text-accent">PRO</span>
                : <ProBadge className="ml-1.5" />)}
            </span>
            {id === 'sessions' && <CountBadge n={unread} />}
            {find && !on && <CountBadge n={fresh} />}
          </a>
        );
      })}
    </nav>
  );
}

/** Invites waiting for my answer that I haven't opened. */
export function useUnread() {
  const api = usePartners();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!api) return;
    let alive = true;
    const run = () => api.unread().then((x) => { if (alive) setN(x); }).catch(() => undefined);
    void run();
    const on = () => void run();
    window.addEventListener('partners-changed', on);
    return () => { alive = false; window.removeEventListener('partners-changed', on); };
  }, [api]);
  return n;
}
export const partnersChanged = () => window.dispatchEvent(new Event('partners-changed'));

export function SampleTag() {
  return <span className="shrink-0 rounded-md border border-line px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide text-muted">Sample climber</span>;
}

export function MatchBadge({ m, big }: { m: Match; big?: boolean }) {
  return (
    <span className={cx('flex shrink-0 flex-col items-center justify-center rounded-2xl', big ? 'h-20 w-20 bg-accent/15' : 'h-14 w-14 bg-accent/10')} aria-label={m.pct + '% match' + (m.limited ? ', limited information' : '')}>
      <b className={cx('font-display font-black leading-none text-route', big ? 'text-[30px]' : 'text-xl')}>{m.pct}%</b>
      <span className="text-[10px] font-semibold text-muted">{m.limited ? 'limited info' : 'match'}</span>
    </span>
  );
}

export function gradeLine(p: Partial<PartnerProfile>) {
  const out: { t: 'route' | 'boulder'; text: string }[] = [];
  if (p.route?.comfy != null) out.push({ t: 'route', text: bandText('route', p.route.comfy) });
  if (p.boulder?.comfy != null) out.push({ t: 'boulder', text: bandText('boulder', p.boulder.comfy) });
  return out;
}

/** Distances come from positions rounded to about 10 km, so they're shown roughly. */
export function distText(km: number, units: 'lb' | 'kg') {
  if (km < 5) return units === 'lb' ? 'under 3 mi' : 'under 5 km';
  return '≈' + fmtDistance(km, units).replace(/\.\d/, '');
}
/** Radius chips: 5, 10, 25, 50, 100 km, or round miles. */
export const radiusText = (km: number, units: 'lb' | 'kg') => {
  if (units !== 'lb') return km + ' km';
  const mi = km / 1.609344;
  return (mi < 10 ? Math.round(mi) : Math.round(mi / 5) * 5) + ' mi';
};

export function placeText(c: Climber, units: 'lb' | 'kg') {
  return [c.p.about?.city, c.km != null ? distText(c.km, units) : null].filter(Boolean).join(' · ');
}

export function activeText(days?: number) {
  if (days == null) return null;
  if (days <= 1) return 'Active today';
  if (days <= 7) return 'Active this week';
  if (days <= 31) return 'Active this month';
  return 'Not active lately';
}

/** One climber in Find, Requests or Saved. */
export function ClimberCard({ c, m, units, foot }: { c: Climber; m?: Match; units: 'lb' | 'kg'; foot?: ReactNode }) {
  const p = c.p;
  const gym = p.gyms?.primary;
  const checked = p.belay?.['lead-belay'] === 'gym' || p.belay?.['tr-belay'] === 'gym';
  return (
    <article className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-4">
      <a href={href('/crew/p/' + c.id)} className="flex items-start gap-3 text-ink no-underline">
        <CrewAvatar p={c} size={56} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-1.5">
            <b className="truncate text-[17px]">{nameOf(c)}</b>
            {p.about?.pronouns && <span className="shrink-0 text-xs text-muted">{p.about.pronouns}</span>}
          </span>
          {placeText(c, units) && <span className="flex items-center gap-1 truncate text-xs text-muted"><MapPin size={12} aria-hidden="true" />{placeText(c, units)}</span>}
          {gym && <span className="truncate text-xs text-muted">{gym.name}</span>}
          {c.sample && <span className="mt-1 self-start"><SampleTag /></span>}
        </span>
        {m && <MatchBadge m={m} />}
      </a>
      <div className="flex flex-wrap gap-1.5">
        {gradeLine(p).map((g) => <span key={g.t} className={cx('rounded-lg px-2 py-1 font-mono text-xs font-bold', g.t === 'route' ? 'bg-accent/15 text-route' : 'bg-orange/15 text-boulder')}>{g.text}</span>)}
        {(p.style?.approach ?? []).slice(0, 2).map((a) => <span key={a} className="rounded-lg bg-surface-2 px-2 py-1 text-xs font-semibold">{APPROACHES.find((x) => x.id === a)?.label}</span>)}
        {checked && <span className="flex items-center gap-1 rounded-lg bg-surface-2 px-2 py-1 text-xs font-semibold"><BadgeCheck size={13} className="text-route" aria-hidden="true" />Gym-certified belay</span>}
      </div>
      {m && m.reasons.length > 0 && <p className="m-0 text-[13px] leading-snug text-muted">{m.reasons.slice(0, 3).join(' · ')}</p>}
      {foot}
    </article>
  );
}

/** "5.5–5.9", "V7+": a typical-gym-grade range in the viewer's grade system. */
export function rangeText(t: 'route' | 'boulder', b: Band) {
  const top = (t === 'route' ? ROUTE_GRADES : BOULDER_GRADES).length - 1;
  const lo = gradeLabel(t, b.lo);
  return b.hi >= top ? lo.replace(/\+$/, '') + '+' : lo + '–' + gradeLabel(t, b.hi);
}
/** The range a stored grade falls in, with its name. */
export function bandText(t: 'route' | 'boulder', idx: number | undefined) {
  const b = bandOf(t, idx);
  return b ? rangeText(t, b) + ' ' + b.name : '';
}
/** Drop-down of grade ranges. `end` says which index of the range is stored: the climber's own grade, or a filter's lower or upper edge. */
export function BandSelect({ t, value, onChange, label, id, end = 'at' }: { t: 'route' | 'boulder'; value?: number; onChange: (v: number | undefined) => void; label: string; id?: string; end?: 'at' | 'lo' | 'hi' }) {
  const cur = bandOf(t, value);
  return (
    <select id={id} aria-label={id ? undefined : label} value={cur ? BANDS[t].indexOf(cur) : ''} onChange={(e) => onChange(e.target.value === '' ? undefined : BANDS[t][Number(e.target.value)][end])}
      className="min-h-12 w-full rounded-[14px] border border-line bg-surface px-3 text-base text-ink">
      <option value="">—</option>
      {BANDS[t].map((b, i) => <option key={b.name} value={i}>{rangeText(t, b)} {b.name}</option>)}
    </select>
  );
}

// ---------------------------------------------------------------------------
// New climbers at my gyms: a count on Find partners, worked out on this phone.
// ---------------------------------------------------------------------------
const SEEN = 'dynomark.partners.seen';
const NOTIFY = 'dynomark.partners.notify';
export const notifyOn = () => { try { return localStorage.getItem(NOTIFY) !== 'off'; } catch { return true; } };
export const setNotify = (on: boolean) => { try { localStorage.setItem(NOTIFY, on ? 'on' : 'off'); } catch { /* ignore */ } partnersChanged(); };
const readSeen = (): string[] | null => { try { const v = localStorage.getItem(SEEN); return v ? JSON.parse(v) : null; } catch { return null; } };
export function markSeen(ids: string[]) {
  const next = [...new Set([...(readSeen() ?? []), ...ids])].slice(-500);
  try { localStorage.setItem(SEEN, JSON.stringify(next)); } catch { /* ignore */ }
  partnersChanged();
}
async function countNew(api: PartnerApi) {
  const m = await api.mine();
  if (!m?.listed) return 0;
  const gyms = new Set([m.gyms.primary, ...(m.gyms.secondary ?? [])].map((g) => g?.id).filter(Boolean));
  const r = await api.find({ near: m.near, maxKm: DEFAULT_RADIUS_KM, page: 0, quiet: true });
  const here = r.climbers.filter((c) => c.relation === 'none' && [c.p.gyms?.primary, ...(c.p.gyms?.secondary ?? [])].some((g) => g && gyms.has(g.id))).map((c) => c.id);
  const seen = readSeen();
  if (!seen) { markSeen(here); return 0; }
  return here.filter((id) => !seen.includes(id)).length;
}
/** Climbers at my gyms I haven't seen in Find yet. */
export function useNewClimbers() {
  const api = usePartners();
  const { isPro } = usePro();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!api || !isPro) { setN(0); return; }
    let alive = true;
    const run = () => { if (!notifyOn()) { setN(0); return; } countNew(api).then((x) => { if (alive) setN(x); }).catch(() => undefined); };
    run();
    window.addEventListener('partners-changed', run);
    return () => { alive = false; window.removeEventListener('partners-changed', run); };
  }, [api, isPro]);
  return n;
}
export function CountBadge({ n }: { n: number }) {
  return n > 0 ? <span aria-label={n + ' new'} className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-orange px-1 text-[11px] font-black text-accent-ink ring-2 ring-bg">{n}</span> : null;
}

/** Multi-select chips. */
export function Chips<T extends string>({ options, value, onChange, max, label }: { options: { id: T; label: string }[]; value: T[]; onChange: (v: T[]) => void; max?: number; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o.id);
        return <Chip key={o.id} selected={on} onClick={() => onChange(on ? value.filter((x) => x !== o.id) : max && value.length >= max ? value : [...value, o.id])}>{o.label}</Chip>;
      })}
    </div>
  );
}

/** Single-select chips; tapping the selected one clears it unless `required`. */
export function Pick<T extends string>({ options, value, onChange, label, required }: { options: { id: T; label: string }[]; value?: T; onChange: (v: T | undefined) => void; label: string; required?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(value === o.id && !required ? undefined : o.id)}
          className={cx('inline-flex min-h-10 shrink-0 items-center rounded-full border px-3.5 text-[13px] font-semibold', value === o.id ? 'border-ink bg-ink text-bg' : 'border-line bg-surface text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A grade drop-down (indexes). */
export function GradeSelect({ t, value, onChange, label, id }: { t: 'route' | 'boulder'; value?: number; onChange: (v: number | undefined) => void; label: string; id?: string }) {
  const n = (t === 'route' ? ROUTE_GRADES : BOULDER_GRADES).length;
  return (
    <select id={id} aria-label={id ? undefined : label} value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
      className="min-h-12 w-full rounded-[14px] border border-line bg-surface px-3 text-base text-ink">
      <option value="">—</option>
      {Array.from({ length: n }, (_, i) => <option key={i} value={i}>{gradeLabel(t, i)}</option>)}
    </select>
  );
}

export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-4">
      <div className="flex items-center justify-between gap-2"><h2 className="m-0 font-display text-lg font-black">{title}</h2>{right}</div>
      {children}
    </section>
  );
}

/** Safety line shown wherever two climbers might meet. */
export function SafetyNote() {
  return <p className="m-0 rounded-xl border border-line px-3 py-2 text-xs leading-snug text-muted">Meet at the gym. Do a partner check before every climb, whatever a profile says: DYNOMARK doesn’t verify belay skills or identities.</p>;
}

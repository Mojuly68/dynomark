// My climber profile for Find partners: six short steps, saved after each one, then an overview where the
// climber lists or unlists it, chooses who sees each section, shares log stats, exports or switches it off.
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Download, Search, X } from 'lucide-react';
import { useCrew } from '../crew/CrewProvider';
import { DemoNote } from '../crew/ui';
import { Button, Empty, IconButton, Segmented, Toggle, cx, inputCls } from '../components/ui';
import { useToast } from '../components/Toast';
import { navigate } from '../lib/router';
import { useStore } from '../store/Store';
import { searchGyms, useDirectory, type DirGym } from '../lib/gymdir';
import { saveBlob } from '../lib/backup';
import { usePartners } from '../partners/api';
import { ProBadge, usePro, useUpsell } from '../lib/pro';
import { logValues, sharedValues } from '../partners/stats';
import {
  AGE_BANDS, APPROACHES, DAYS, GENDERS, LANGUAGES, LOG_STATS, PRONOUNS, QUALS,
  SECTIONS, STEPS, TEXT_MAX, TIMES, blankProfile, listProblems, roundNear, sanitizeProfile, textProblem,
  type GymRef, type LogStat, type PartnerProfile, type Qual, type Shown,
} from '../partners/model';
import { BandSelect, Chips, Pick, Section, bandText, boulderText, notifyOn, routeText, setNotify } from '../partners/ui';

export function PartnerMe() {
  const crew = useCrew();
  const api = usePartners();
  const toast = useToast();
  const { data } = useStore();
  const [p, setP] = useState<PartnerProfile | null>(null);
  const [step, setStep] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const { isPro } = usePro();

  useEffect(() => {
    if (!api) return;
    let alive = true;
    api.mine().then((m) => {
      if (!alive) return;
      const cur = m ? sanitizeProfile(m) : blankProfile();
      setP(cur);
      setStep(cur.done.length >= STEPS.length ? null : Math.min(STEPS.length - 1, firstMissing(cur)));
    }).catch(() => toast("Couldn't load your climber profile."));
    return () => { alive = false; };
  }, [api, toast]);

  if (!crew || crew.status !== 'ready') return <Empty title="Join Crew first" action={<Button variant="primary" onClick={() => navigate('/crew')}>Open Crew</Button>} />;
  if (!api || !p) return <div role="status" className="py-16 text-center text-sm text-muted">Loading…</div>;

  const save = async (next: PartnerProfile, msg?: string) => {
    setBusy(true);
    try { await api.save(next); setP(next); if (msg) toast(msg); return true; }
    catch (e) { toast(e instanceof Error ? e.message : "Couldn't save. Try again."); return false; }
    finally { setBusy(false); }
  };

  if (step != null) {
    const problem = stepProblem(step, p);
    const next = async () => {
      const done = [...new Set([...p.done, step])].sort();
      // Finishing the profile for the first time lists it (the last step says so).
      const finished = p.done.length < STEPS.length && done.length >= STEPS.length;
      const list = finished && isPro && listProblems(p).length === 0;
      const ok = await save({ ...p, done, listed: list ? true : p.listed }, list ? 'You’re listed in Find partners' : undefined);
      if (!ok) return;
      window.scrollTo({ top: 0 });
      setStep(done.length >= STEPS.length || step === STEPS.length - 1 ? null : step + 1);
    };
    return (
      <div className="flex flex-col gap-4 pb-6">
        <header className="flex items-center gap-2">
          <IconButton label={step === 0 ? 'Back' : 'Previous step'} onClick={() => (step === 0 ? (p.done.length ? setStep(null) : navigate('/crew/find')) : setStep(step - 1))}><ArrowLeft size={20} aria-hidden="true" /></IconButton>
          <span className="flex-1 text-center text-[13px] font-semibold text-muted">Step {step + 1} of {STEPS.length}</span>
          {p.done.length > 0 ? <Button size="sm" variant="ghost" onClick={() => setStep(null)}>Overview</Button> : <span className="w-11" />}
        </header>
        <div aria-hidden="true" className="grid gap-1" style={{ gridTemplateColumns: `repeat(${STEPS.length}, 1fr)` }}>
          {STEPS.map((_, i) => <span key={i} className={cx('h-1.5 rounded-full', i <= step ? 'bg-accent' : p.done.includes(i) ? 'bg-accent/40' : 'bg-surface-2')} />)}
        </div>
        {crew.mode === 'demo' && <DemoNote />}
        <h1 className="m-0 font-display text-[28px] font-black leading-tight tracking-tight">{STEPS[step]}</h1>
        <StepBody step={step} p={p} set={setP} />
        {isPro && step === STEPS.length - 1 && p.done.length < STEPS.length && <p className="m-0 rounded-2xl border border-accent/40 bg-accent/10 px-3.5 py-2.5 text-[13px]">Saving lists you: climbers 18+ who fit your preferences can find you. You can pause it any time.</p>}
        {problem && <p role="alert" className="m-0 text-sm text-[#FFB199]">{problem}</p>}
        <Button variant="primary" size="lg" disabled={busy || !!problem} onClick={() => void next()}>{busy ? 'Saving…' : step === STEPS.length - 1 ? 'Save profile' : 'Save and continue'}</Button>
        {step > 0 && <p className="m-0 text-center text-xs text-muted">Everything is optional except where it says so. Saved after each step.</p>}
      </div>
    );
  }

  return <Overview p={p} save={save} edit={setStep} logs={logValues(data)} demo={crew.mode === 'demo'} />;
}

function firstMissing(p: PartnerProfile) {
  for (let i = 0; i < STEPS.length; i++) if (!p.done.includes(i)) return i;
  return 0;
}

/** What blocks "Save and continue" on a step. */
function stepProblem(step: number, p: PartnerProfile): string | null {
  if (step === 0) {
    if (!p.adult) return 'Find partners is for climbers 18 and older.';
    if (!p.about.city.trim()) return 'Add your city.';
    return textProblem(p.about.city, TEXT_MAX.city) ?? textProblem(p.about.area, TEXT_MAX.area) ?? textProblem(p.about.pronouns, TEXT_MAX.pronouns) ?? textProblem(p.about.bio, TEXT_MAX.bio);
  }
  if (step === 1 && p.route.comfy == null && p.boulder.comfy == null) return 'Add your typical gym grade for routes or boulders.';
  if (step === 3 && !p.gyms.primary) return 'Choose your main gym.';
  return null;
}

// ---------------------------------------------------------------------------
// The six steps.
// ---------------------------------------------------------------------------
function StepBody({ step, p, set }: { step: number; p: PartnerProfile; set: (p: PartnerProfile) => void }) {
  const { data } = useStore();
  const up = <K extends keyof PartnerProfile>(k: K, v: Partial<PartnerProfile[K]>) => set({ ...p, [k]: Array.isArray(v) ? v : { ...(p[k] as object), ...v } } as PartnerProfile);
  const L = ({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) => <label htmlFor={htmlFor} className="text-[13px] font-semibold text-muted">{children}</label>;

  if (step === 0) {
    const customPronoun = p.about.pronouns && !PRONOUNS.includes(p.about.pronouns);
    return (
      <div className="flex flex-col gap-4">
        <button type="button" role="checkbox" aria-checked={p.adult} onClick={() => set({ ...p, adult: !p.adult, listed: p.adult ? false : p.listed })}
          className={cx('flex min-h-16 items-center gap-3 rounded-2xl border-2 px-3.5 py-3 text-left', p.adult ? 'border-accent bg-accent/10' : 'border-line bg-surface')}>
          <span aria-hidden="true" className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2', p.adult ? 'border-accent bg-accent text-accent-ink' : 'border-muted')}>{p.adult && <Check size={16} strokeWidth={3} />}</span>
          <span className="flex flex-col gap-0.5"><b className="text-[15px]">I’m 18 or older</b><span className="text-xs leading-snug text-muted">Required to be listed and to search. Your age is never shown. Under 18? Crew with friends you know still works.</span></span>
        </button>
        <div className="flex flex-col gap-1.5"><L htmlFor="pm-city">City (required)</L><input id="pm-city" className={inputCls} value={p.about.city} maxLength={TEXT_MAX.city} onChange={(e) => up('about', { city: e.target.value })} placeholder="e.g. Oakland" autoComplete="address-level2" /></div>
        <div className="flex flex-col gap-1.5"><L htmlFor="pm-area">Neighborhood or area (optional)</L><input id="pm-area" className={inputCls} value={p.about.area} maxLength={TEXT_MAX.area} onChange={(e) => up('about', { area: e.target.value })} placeholder="e.g. East Bay" /></div>
        <div className="flex flex-col gap-1.5">
          <L>Pronouns (optional)</L>
          <Pick label="Pronouns" options={PRONOUNS.map((x) => ({ id: x, label: x }))} value={customPronoun ? undefined : p.about.pronouns || undefined} onChange={(v) => up('about', { pronouns: v ?? '' })} />
          <input aria-label="Other pronouns" className={inputCls} value={customPronoun ? p.about.pronouns : ''} maxLength={TEXT_MAX.pronouns} onChange={(e) => up('about', { pronouns: e.target.value })} placeholder="Or type your own" />
        </div>
        <div className="flex flex-col gap-1.5"><L>Languages (optional)</L><Chips label="Languages" options={LANGUAGES.map((x) => ({ id: x, label: x }))} value={p.about.languages} max={5} onChange={(v) => up('about', { languages: v })} /></div>
        <div className="flex flex-col gap-1.5">
          <L htmlFor="pm-bio">A line about you (optional)</L>
          <textarea id="pm-bio" rows={3} className={inputCls} value={p.about.bio} maxLength={TEXT_MAX.bio} onChange={(e) => up('about', { bio: e.target.value })} placeholder="What you climb and what you’re looking for" />
          <span className="text-xs text-muted">{p.about.bio.length}/{TEXT_MAX.bio} · No links, handles or phone numbers: climbers reach each other in DYNOMARK.</span>
        </div>
        <h2 className="m-0 mt-1 font-display text-lg font-black">Matching</h2>
        <p className="m-0 -mt-2 text-xs text-muted">Optional and never shown. You and a partner only see each other when you both fit what the other asked for.</p>
        <div className="flex flex-col gap-1.5"><L>I am</L><Pick label="I am" options={GENDERS} value={p.me?.gender} onChange={(v) => set({ ...p, me: { ...p.me, gender: v } })} /></div>
        <div className="flex flex-col gap-1.5"><L>My age</L><Pick label="My age" options={AGE_BANDS} value={p.me?.age} onChange={(v) => set({ ...p, me: { ...p.me, age: v } })} /></div>
        <div className="flex flex-col gap-1.5"><L>Partner: male or female (none picked = either)</L><Chips label="Partner gender" options={GENDERS} value={p.want?.genders ?? []} onChange={(v) => set({ ...p, want: { genders: v, ages: p.want?.ages ?? [] } })} /></div>
        <div className="flex flex-col gap-1.5"><L>Partner age (none picked = any)</L><Chips label="Partner age" options={AGE_BANDS} value={p.want?.ages ?? []} onChange={(v) => set({ ...p, want: { genders: p.want?.genders ?? [], ages: v } })} /></div>
        <p className="m-0 text-xs text-muted">Your name and photo come from Crew. Your exact location is never on your profile.</p>
      </div>
    );
  }

  if (step === 1) {
    const logs = logValues(data);
    const fromLog = () => set({
      ...p,
      route: { ...p.route, comfy: p.route.comfy ?? (logs.recentRoute != null ? Math.max(0, logs.recentRoute - 1) : undefined) },
      boulder: { ...p.boulder, comfy: p.boulder.comfy ?? (logs.recentBoulder != null ? Math.max(0, logs.recentBoulder - 1) : undefined) },
    });
    const any = logs.recentRoute != null || logs.recentBoulder != null;
    return (
      <div className="flex flex-col gap-4">
        {any && (
          <button type="button" onClick={fromLog} className="flex min-h-14 items-center gap-3 rounded-2xl border border-accent/40 bg-accent/10 px-3.5 py-2.5 text-left">
            <Download size={18} className="shrink-0 text-route" aria-hidden="true" />
            <span className="flex flex-col"><b className="text-[15px]">Use my DYNOMARK log</b><span className="text-xs text-muted">Fills your typical gym grade from your recent sends{logs.recentRoute != null ? ': ' + bandText('route', Math.max(0, logs.recentRoute - 1)) : ''}{logs.recentBoulder != null ? (logs.recentRoute != null ? ', ' : ': ') + bandText('boulder', Math.max(0, logs.recentBoulder - 1)) : ''}. You can change them.</span></span>
          </button>
        )}
        {(['route', 'boulder'] as const).map((t) => (
          <div key={t} className="flex flex-col gap-3">
            <h2 className={cx('m-0 mt-1 font-display text-lg font-black', t === 'route' ? 'text-route' : 'text-boulder')}>{t === 'route' ? 'Routes' : 'Bouldering'}</h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><GradeField t={t} label="Typical gym grade" value={p[t].comfy} on={(v) => up(t, { comfy: v })} /></div>
              <GradeField t={t} label="Partner grades from" end="lo" value={p[t].lo} on={(v) => up(t, { lo: v })} />
              <GradeField t={t} label="to" end="hi" value={p[t].hi} on={(v) => up(t, { hi: v })} />
            </div>
          </div>
        ))}
        <p className="m-0 text-xs text-muted">Fill in routes, bouldering or both. Leave the partner grades empty for anyone.</p>
      </div>
    );
  }

  if (step === 2) {
    const setQual = (q: Qual, v: 'no' | 'self' | 'gym') => { const b = { ...p.belay }; if (v === 'no') delete b[q]; else b[q] = v; set({ ...p, belay: b }); };
    return (
      <div className="flex flex-col gap-4">
        <p className="m-0 text-sm leading-snug text-muted">What you can do. “Gym-certified” means a gym tested you (a belay card or test). DYNOMARK doesn’t check either.</p>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {QUALS.map((q) => {
            const v = p.belay[q.id] ?? 'no';
            return (
              <li key={q.id} className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-3">
                <b className="text-[15px]">{q.label}</b>
                <Segmented size="sm" label={q.label} value={v} onChange={(x) => setQual(q.id, x)} options={[{ value: 'no', label: 'No' }, { value: 'self', label: q.id === 'lead-belay' ? 'Lead belay certified' : 'Yes' }, ...(q.gymCanVerify ? [{ value: 'gym' as const, label: 'Gym-certified' }] : [])]} />
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  if (step === 3) return <GymsStep p={p} set={set} />;

  if (step === 4) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5"><L>Days</L><Chips label="Days" options={DAYS.map((d) => ({ id: d.id, label: d.short }))} value={p.availability.days} onChange={(v) => up('availability', { days: v })} /></div>
        <div className="flex flex-col gap-1.5"><L>Weekday times</L><Chips label="Weekday times" options={TIMES} value={p.availability.times} onChange={(v) => up('availability', { times: v })} /></div>
        <div className="flex flex-col gap-1.5"><L>Weekend times</L><Chips label="Weekend times" options={TIMES} value={p.availability.weekend ?? []} onChange={(v) => up('availability', { weekend: v })} /></div>
        <p className="m-0 text-xs text-muted">Leave weekend times empty if they’re the same as weekdays.</p>
      </div>
    );
  }

  // Step 6: how you climb.
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5"><L>Your sessions are</L><Chips label="Approach" options={APPROACHES} value={p.style.approach} max={3} onChange={(v) => up('style', { approach: v })} /></div>
    </div>
  );
}

function GradeField({ t, label, value, on, end }: { t: 'route' | 'boulder'; label: string; value?: number; on: (v: number | undefined) => void; end?: 'at' | 'lo' | 'hi' }) {
  const id = 'g-' + t + '-' + label.replace(/\W+/g, '');
  return <div className="flex flex-col gap-1.5"><label htmlFor={id} className="text-[13px] font-semibold text-muted">{label}</label><BandSelect id={id} t={t} label={label} value={value} onChange={on} end={end} /></div>;
}

const ref = (g: DirGym): GymRef => ({ id: g.id, name: g.name, city: g.city, lat: g.lat ?? undefined, lng: g.lng ?? undefined });

function GymsStep({ p, set }: { p: PartnerProfile; set: (p: PartnerProfile) => void }) {
  const dir = useDirectory();
  const { data } = useStore();
  const [q, setQ] = useState('');
  const [slot, setSlot] = useState<'primary' | 'secondary'>(p.gyms.primary ? 'secondary' : 'primary');
  const mine: GymRef[] = useMemo(() => (data.savedGyms ?? []).filter((g) => !g.custom && !g.outdoor).map((g) => ({ id: g.id, name: g.name, city: g.city, lat: g.lat, lng: g.lng })), [data.savedGyms]);
  const results: GymRef[] = useMemo(() => (dir && q.trim().length >= 2 ? searchGyms(dir.gyms.filter((g) => !g.custom && !g.outdoor), q).slice(0, 8).map(ref) : []), [dir, q]);
  const taken = new Set([p.gyms.primary?.id, ...p.gyms.secondary.map((g) => g.id)]);
  const add = (g: GymRef) => {
    const gyms = { ...p.gyms };
    if (slot === 'primary') { gyms.primary = g; gyms.secondary = gyms.secondary.filter((x) => x.id !== g.id); }
    else gyms.secondary = [...gyms.secondary.filter((x) => x.id !== g.id), g].slice(0, 5);
    const near = gyms.primary?.lat != null && gyms.primary.lng != null ? roundNear(gyms.primary.lat, gyms.primary.lng) : p.near;
    set({ ...p, gyms, near });
    setQ('');
    if (slot === 'primary') setSlot('secondary');
  };
  const drop = (id: string) => set({ ...p, gyms: { primary: p.gyms.primary?.id === id ? undefined : p.gyms.primary, secondary: p.gyms.secondary.filter((g) => g.id !== id) } });
  const Row = ({ g, tag }: { g: GymRef; tag: string }) => (
    <li className="flex min-h-12 items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2">
      <span className="flex min-w-0 flex-1 flex-col"><b className="truncate text-[15px]">{g.name}</b><span className="truncate text-xs text-muted">{tag}{g.city ? ' · ' + g.city : ''}</span></span>
      <IconButton label={'Remove ' + g.name} onClick={() => drop(g.id)}><X size={17} aria-hidden="true" /></IconButton>
    </li>
  );
  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 text-sm leading-snug text-muted">Which gyms do you climb at? Pick your main gym, then any others (up to five).</p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {p.gyms.primary && <Row g={p.gyms.primary} tag="Main gym" />}
        {p.gyms.secondary.map((g) => <Row key={g.id} g={g} tag="Also climb at" />)}
      </ul>
      <div className="flex flex-col gap-2">
        <Segmented size="sm" label="Add as" value={slot} onChange={setSlot} options={[{ value: 'primary', label: 'Main gym' }, { value: 'secondary', label: 'Also climb at' }]} />
        <div className="flex min-h-12 items-center gap-2 rounded-[14px] border border-line bg-surface px-3.5">
          <Search size={17} className="shrink-0 text-muted" aria-hidden="true" />
          <input aria-label="Search gyms" value={q} onChange={(e) => setQ(e.target.value)} placeholder={dir === undefined ? 'Loading gyms…' : 'Search gyms by name or city'} className="h-11 min-w-0 flex-1 border-0 bg-transparent text-base text-ink outline-none" />
        </div>
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {(q.trim().length >= 2 ? results : mine).filter((g) => !taken.has(g.id)).slice(0, 8).map((g) => (
            <li key={g.id}><button type="button" onClick={() => add(g)} className="flex min-h-12 w-full flex-col justify-center rounded-xl px-3 py-1.5 text-left hover:bg-surface-2"><b className="text-[15px]">{g.name}</b><span className="text-xs text-muted">{g.city}</span></button></li>
          ))}
        </ul>
        {q.trim().length < 2 && mine.length > 0 && <span className="text-xs text-muted">Your gyms. Search for others.</span>}
      </div>
      <p className="m-0 text-xs text-muted">Others see your gyms and a distance rounded to about 10 km (6 mi). Never an address. Gyms you added yourself stay on this phone.</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Overview: list it, who sees what, stats from the log, export, switch off.
// ---------------------------------------------------------------------------
function Overview({ p, save, edit, logs, demo }: { p: PartnerProfile; save: (p: PartnerProfile, msg?: string) => Promise<boolean>; edit: (s: number) => void; logs: ReturnType<typeof logValues>; demo: boolean }) {
  const { isPro } = usePro();
  const upsell = useUpsell();
  const problems = listProblems(p);
  const [notify, setOn] = useState(notifyOn);
  const setShow = (s: keyof PartnerProfile['show'], v: Shown) => void save({ ...p, show: { ...p.show, [s]: v } });
  const share = (k: LogStat, on: boolean) => {
    const s = { ...p.log.share, [k]: on };
    void save({ ...p, log: { share: s, values: sharedValues(logs, s), at: new Date().toISOString() } });
  };
  const fmt = (k: LogStat, v?: number) => v == null ? '—' : k === 'topRoute' || k === 'recentRoute' ? routeText(v) : k === 'topBoulder' || k === 'recentBoulder' ? boulderText(v) : k === 'flashRate' ? v + '%' : String(v);
  const exportJson = async () => {
    const blob = new Blob([JSON.stringify({ app: 'DYNOMARK', kind: 'climber-profile', exportedAt: new Date().toISOString(), profile: p }, null, 2)], { type: 'application/json' });
    await saveBlob('DYNOMARK-climber-profile.json', blob);
  };
  return (
    <div className="flex flex-col gap-4 pb-6">
      <header className="flex items-center gap-2">
        <IconButton label="Back to Find partners" onClick={() => navigate('/crew/find')}><ArrowLeft size={20} aria-hidden="true" /></IconButton>
        <h1 className="m-0 flex-1 font-display text-[24px] font-black">My climber profile</h1>
      </header>
      {demo && <DemoNote />}
      <section className={cx('flex flex-col gap-3 rounded-[20px] border-2 p-4', p.listed ? 'border-accent bg-accent/10' : 'border-line bg-surface')}>
        <span className="flex flex-col gap-0.5"><b className="text-[17px]">{p.listed ? 'Listed in Find partners' : isPro ? 'Listing paused' : 'Not listed: listing needs Pro'}</b><span className="text-[13px] leading-snug text-muted">{p.listed ? 'Climbers 18+ who fit your preferences can find you and ask to connect.' : 'Nobody can find you. Your crew is unchanged.'}</span></span>
        <div className="flex min-h-11 items-center gap-3">
          <span className="flex-1 text-sm font-semibold">Pause my listing</span>
          <Toggle label="Pause my listing" checked={!p.listed} onChange={(pause) => { if (!pause && !isPro) { upsell({ title: 'Find partners is part of Pro', body: 'Pro lists your climber profile so climbers near you can find you, and lets you search, connect and invite your crew to climb. Your profile stays saved either way.' }); return; } if (!pause && problems.length) return; void save({ ...p, listed: !pause }, pause ? 'You’re hidden from Find' : 'You’re listed'); }} />
        </div>
        <div className="flex min-h-11 items-center gap-3">
          <span className="flex flex-1 flex-col"><span className="text-sm font-semibold">Tell me about new climbers</span><span className="text-xs text-muted">A count on Find partners when someone new at your gyms is looking.</span></span>
          <Toggle label="Tell me about new climbers" checked={notify} onChange={(on) => { setNotify(on); setOn(on); }} />
        </div>
        {!isPro && <p className="m-0 flex items-center gap-2 text-[13px] text-muted"><ProBadge />Listing and searching are part of Pro. Your profile is saved and ready.</p>}
        {problems.length > 0 && <ul className="m-0 flex list-disc flex-col gap-0.5 pl-5 text-[13px] text-[#FFB199]">{problems.map((x) => <li key={x}>{x}</li>)}</ul>}
      </section>

      <Section title="Edit">
        <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0">
          {STEPS.map((s, i) => (
            <li key={s}><button type="button" onClick={() => edit(i)} className="flex min-h-12 w-full items-center gap-2 rounded-xl bg-bg px-3 text-left text-[13px] font-semibold">
              {p.done.includes(i) ? <Check size={15} className="shrink-0 text-route" aria-hidden="true" /> : <span className="h-2 w-2 shrink-0 rounded-full bg-orange" aria-label="Not done" />}{s}
            </button></li>
          ))}
        </ul>
      </Section>

      <Section title="Who sees what">
        <p className="m-0 -mt-1 text-xs text-muted">Everyone = listed climbers 18+ who can find you. Crew = friends only.</p>
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {SECTIONS.filter((s) => s.id !== 'photo').map((s) => (
            <li key={s.id} className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold">{s.label}</span>
              <Segmented size="sm" label={'Who sees ' + s.label} value={p.show[s.id]} onChange={(v) => setShow(s.id, v)} options={[{ value: 'everyone', label: 'Everyone' }, { value: 'crew', label: 'Crew' }, { value: 'hidden', label: 'Nobody' }]} />
            </li>
          ))}
        </ul>
        <p className="m-0 text-xs text-muted">Your belay skills always show on your profile, so partners can check them. Your photo follows your Crew photo setting.</p>
      </Section>

      <Section title="Stats from my log">
        <p className="m-0 -mt-1 text-xs text-muted">Off unless you switch them on. Copied when you switch one on; your log stays on this phone.</p>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {LOG_STATS.map((s) => (
            <li key={s.id} className="flex min-h-11 items-center gap-3">
              <span className="flex flex-1 flex-col"><span className="text-sm font-semibold">{s.label}</span><span className="font-mono text-xs text-muted">{fmt(s.id, logs[s.id])}</span></span>
              <Toggle label={'Share ' + s.label} checked={!!p.log.share[s.id]} onChange={(on) => share(s.id, on)} />
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Your data">
        <Button variant="ghost" className="justify-start" onClick={() => void exportJson()}><Download size={17} aria-hidden="true" />Export my climber profile (JSON)</Button>
        <p className="m-0 text-xs text-muted">Deleting your Crew account in Crew › Sharing &amp; privacy deletes this profile, requests and invites.</p>
      </Section>
    </div>
  );
}

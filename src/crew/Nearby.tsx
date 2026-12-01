// Crew nearby: friends (and, if both choose it, other climbers) close by with DYNOMARK open. Off until switched on.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Bluetooth, MoreHorizontal, UserPlus } from 'lucide-react';
import { Button, IconButton, Sheet, cx } from '../components/ui';
import { useToast } from '../components/Toast';
import { href } from '../lib/router';
import { CREW_MODE, useCrew } from './CrewProvider';
import { BlockReasons } from './BlockReasons';
import { hasRadio, openRadio, type RadioState } from './radio';
import type { NearbyMode } from './local';
import type { CrewProfile, Person, Relation } from './types';
import { CrewAvatar, displayName } from './ui';

const CODE_MS = 8 * 60_000;

interface NearbyValue {
  /** This phone and the Crew server both offer it. */
  supported: boolean;
  mode: NearbyMode;
  setMode: (m: NearbyMode) => void;
  state: RadioState | 'starting' | 'server';
  people: Person[];
  reload: () => Promise<void>;
}
const Ctx = createContext<NearbyValue | null>(null);
export const useNearby = (): NearbyValue | null => useContext(Ctx);

function useVisible() {
  const [v, setV] = useState(() => document.visibilityState === 'visible');
  useEffect(() => {
    const f = () => setV(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);
  return v;
}

export function NearbyProvider({ children }: { children: ReactNode }) {
  const crew = useCrew();
  const api = crew?.status === 'ready' ? crew.api : null;
  const setLocal = crew?.setLocal;
  const visible = useVisible();
  const [server, setServer] = useState(false);
  const [state, setState] = useState<NearbyValue['state']>('starting');
  const [found, setFound] = useState<CrewProfile[]>([]);
  const [relations, setRelations] = useState<Map<string, Relation>>(new Map());

  // Crew servers without the migration, and phones without the radio, simply don't show it.
  useEffect(() => {
    if (!api || !(CREW_MODE === 'demo' || hasRadio())) { setServer(false); return; }
    let alive = true;
    api.nearbyReady().then((ok) => { if (alive) setServer(ok); }).catch(() => undefined);
    return () => { alive = false; };
  }, [api]);

  const mode: NearbyMode = api && server ? crew?.local.nearby ?? 'off' : 'off';
  const listening = mode !== 'off' && visible;

  useEffect(() => {
    setFound([]);
    if (!listening || !api) return;
    let alive = true, asking = false;
    const known = new Map<string, CrewProfile>();
    const missed = new Map<string, number>();
    setState('starting');
    const onSeen = (codes: string[]) => {
      const show = () => {
        if (!alive) return;
        const m = new Map(codes.flatMap((c) => { const p = known.get(c); return p ? [[p.id, p] as const] : []; }));
        setFound((old) => (old.length === m.size && old.every((x) => m.has(x.id)) ? old : Array.from(m.values())));
      };
      show();
      const fresh = codes.filter((c) => !known.has(c) && Date.now() - (missed.get(c) ?? 0) > 15_000).slice(0, 40);
      if (!fresh.length || asking) return;
      asking = true;
      api.nearbyFind(fresh).then((list) => {
        list.forEach(({ code, ...p }) => known.set(code, p));
        fresh.forEach((c) => { if (!known.has(c)) missed.set(c, Date.now()); });
        show();
      }).catch(() => fresh.forEach((c) => missed.set(c, Date.now()))).finally(() => { asking = false; });
    };
    const radio = openRadio(onSeen, (s) => { if (alive) setState(s); }, CREW_MODE === 'demo');
    const begin = () => {
      api.nearbyStart(mode === 'all')
        .then((code) => (alive ? radio.start(code) : null))
        .then((s) => { if (alive && s) setState(s); })
        .catch(() => { if (alive) setState('server'); });
    };
    begin();
    const t = setInterval(begin, CODE_MS);
    return () => { alive = false; clearInterval(t); radio.stop(); };
  }, [listening, mode, api]);

  // Switched off: the code is removed straight away. Put away: it runs out by itself within 10 minutes.
  const was = useRef<NearbyMode>('off');
  useEffect(() => {
    if (was.current !== 'off' && mode === 'off' && api) void api.nearbyStop().catch(() => undefined);
    was.current = mode;
  }, [mode, api]);

  const reload = useCallback(async () => {
    if (!api) return;
    try {
      const [ps, blocked] = await Promise.all([api.people(), api.blocked()]);
      setRelations(new Map(ps.map((p) => [p.id, p.relation])));
      // Someone blocked just now is still on the air until their code changes.
      const out = new Set(blocked.map((b) => b.id));
      setFound((f) => (f.some((p) => out.has(p.id)) ? f.filter((p) => !out.has(p.id)) : f));
    } catch { /* shown as Add */ }
  }, [api]);
  useEffect(() => { if (found.length) void reload(); }, [found, reload]);

  const setMode = useCallback((m: NearbyMode) => setLocal?.((l) => ({ ...l, nearby: m })), [setLocal]);
  const people = useMemo(() => found
    .map((p): Person => ({ ...p, relation: relations.get(p.id) ?? 'none' }))
    .sort((a, b) => Number(b.relation === 'friend') - Number(a.relation === 'friend')), [found, relations]);

  const value = useMemo<NearbyValue>(() => ({ supported: !!api && server, mode, setMode, state, people, reload }), [api, server, mode, setMode, state, people, reload]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** A dot on a friend who is close by. */
export function NearbyDot({ id }: { id: string }) {
  const n = useNearby();
  if (!n?.people.some((p) => p.id === id)) return null;
  return <span className="absolute bottom-0 right-0 h-5 w-5 rounded-full border-[3px] border-bg bg-route"><span className="sr-only">Nearby now</span></span>;
}

const PROBLEM: Partial<Record<NearbyValue['state'], string>> = {
  off: 'Turn on Bluetooth to find your crew nearby.',
  denied: "DYNOMARK isn't allowed to use Bluetooth. You can allow it in Settings › DYNOMARK.",
  unsupported: "This phone can't find climbers nearby.",
  server: "Nearby can't reach Crew right now. It keeps trying.",
};

export const NEARBY_MODES: { id: NearbyMode; name: string; note: string }[] = [
  { id: 'off', name: 'Off', note: "Nobody sees that you're close by." },
  { id: 'crew', name: 'My crew only', note: "You and your friends see each other when you're close by." },
  { id: 'all', name: 'My crew and other climbers', note: "Anyone close by who chose this too. You see each other's username, first name and home gym, and can add each other." },
];

export function NearbyPicker({ value, onChange }: { value: NearbyMode; onChange: (m: NearbyMode) => void }) {
  return (
    <div role="radiogroup" aria-label="Crew nearby" className="flex flex-col gap-2">
      {NEARBY_MODES.map((o) => {
        const on = value === o.id;
        return (
          <button key={o.id} type="button" role="radio" aria-checked={on} onClick={() => onChange(o.id)} className={cx('flex min-h-16 items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-left', on ? 'border-accent bg-accent/10' : 'border-line bg-surface')}>
            <span aria-hidden="true" className={cx('flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-accent' : 'border-muted')}>{on && <span className="h-2.5 w-2.5 rounded-full bg-accent" />}</span>
            <span className="flex flex-col gap-0.5"><b className="text-[15px]">{o.name}</b><span className="text-xs leading-snug text-muted">{o.note}</span></span>
          </button>
        );
      })}
    </div>
  );
}

/** Who is close by right now, or the offer to turn it on. */
export function NearbySection({ onChanged }: { onChanged?: () => void }) {
  const crew = useCrew();
  const n = useNearby();
  const toast = useToast();
  const [setup, setSetup] = useState(false);
  const [pick, setPick] = useState<NearbyMode>('crew');
  const [busy, setBusy] = useState<string | null>(null);
  const [menu, setMenu] = useState<Person | null>(null);
  if (!n?.supported || !crew?.api) return null;
  const api = crew.api;

  const open = () => { setPick(n.mode === 'off' ? 'crew' : n.mode); setSetup(true); };
  const add = async (p: Person) => {
    setBusy(p.id);
    try {
      await api.request(p.id);
      toast(p.relation === 'incoming' ? 'Added to your crew' : 'Request sent to @' + p.username);
      await n.reload();
      onChanged?.();
    } catch { toast("That didn't work. Try again."); }
    finally { setBusy(null); }
  };
  const problem = PROBLEM[n.state];

  return (
    <section className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-4" aria-labelledby="crew-near">
      {n.mode === 'off' ? (
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-ink"><Bluetooth size={21} aria-hidden="true" /></span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5"><h2 id="crew-near" className="m-0 font-display text-lg font-black leading-tight">Crew nearby</h2><span className="text-[13px] leading-snug text-muted">See which friends are at the gym with you. Uses Bluetooth, never your location.</span></span>
          <Button size="sm" variant="primary" onClick={open}>Turn on</Button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <h2 id="crew-near" className="m-0 flex items-center gap-2.5 font-display text-lg font-black">
              <span aria-hidden="true" className={cx('h-2.5 w-2.5 rounded-full', problem ? 'bg-muted' : 'anim-live bg-route')} />Nearby now
            </h2>
            <button type="button" onClick={open} aria-label={'Who sees you nearby: ' + (n.mode === 'crew' ? 'my crew only' : 'my crew and other climbers')} className="flex min-h-11 items-center text-[13px] font-semibold text-route">{n.mode === 'crew' ? 'My crew only' : 'Everyone'}</button>
          </div>
          {problem ? <p role="status" className="m-0 text-sm text-muted">{problem}</p>
            : n.people.length === 0 ? <p role="status" className="m-0 text-sm text-muted">Looking. {n.mode === 'crew' ? 'Friends' : 'They'} need DYNOMARK open with Nearby on too.</p>
            : (
              <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                {n.people.map((p) => (
                  <li key={p.id} className="flex items-center gap-2.5">
                    <CrewAvatar p={p} size={48} />
                    <span className="flex min-w-0 flex-1 flex-col"><b className="truncate text-[15px]">{displayName(p)}</b><span className="truncate text-xs text-muted">{['@' + p.username, p.homeGym].filter(Boolean).join(' · ')}</span></span>
                    {p.relation === 'friend'
                      ? <a href={href('/crew/u/' + p.id)} aria-label={'View ' + displayName(p)} className="flex min-h-11 items-center rounded-xl bg-surface-2 px-3.5 text-sm font-semibold text-ink no-underline">View</a>
                      : (
                        <>
                          {p.relation === 'outgoing' ? <span className="text-[13px] text-muted">Requested</span>
                            : <Button size="sm" variant="primary" disabled={busy === p.id} onClick={() => void add(p)}><UserPlus size={16} aria-hidden="true" />{p.relation === 'incoming' ? 'Accept' : 'Add'}</Button>}
                          <IconButton label={'Options for @' + p.username} onClick={() => setMenu(p)}><MoreHorizontal size={18} aria-hidden="true" /></IconButton>
                        </>
                      )}
                  </li>
                ))}
              </ul>
            )}
        </>
      )}

      <Sheet open={setup} onClose={() => setSetup(false)} title="Crew nearby" footer={<Button variant="primary" className="w-full" onClick={() => { n.setMode(pick); setSetup(false); }}>{pick === 'off' ? 'Turn off' : n.mode === 'off' ? 'Turn on' : 'Save'}</Button>}>
        <NearbyPicker value={pick} onChange={setPick} />
        <p className="m-0 text-xs leading-relaxed text-muted">Only while DYNOMARK is open. Your phone sends out a random code over Bluetooth that changes every few minutes: no name, no account and no location. Blocked climbers never see you.</p>
      </Sheet>
      <Sheet open={!!menu} onClose={() => setMenu(null)} title={menu ? 'Block @' + menu.username : ''}>
        {menu && <BlockReasons person={menu} intro="You stop seeing each other nearby and in search. They aren't told. Tell us why (optional):" onDone={(msg) => { setMenu(null); toast(msg); void n.reload(); onChanged?.(); }} />}
      </Sheet>
    </section>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { useStore } from '../store/Store';
import { useToast } from './Toast';
import { Button, Chip, Sheet, cx, inputCls } from './ui';
import { DISCIPLINE_LABEL } from '../data/gyms';
import { addCustomGym } from '../store/actions';
import { countryName, normText, placeLine, possibleDuplicates, useDirectory, type DirGym } from '../lib/gymdir';
import { PRECISE_PLACE, currentPlace, locationMessage } from '../lib/location';
import { useChooseGym } from './GymFinder';
import { gymRequestLink } from '../lib/support';
import type { Discipline, ID } from '../types';

const CODES = 'AD AE AF AG AI AL AM AO AR AT AU AW AZ BA BB BD BE BF BG BH BI BJ BM BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CW CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MK ML MM MN MO MQ MR MS MT MU MV MW MX MY MZ NA NC NE NG NI NL NO NP NZ OM PA PE PF PG PH PK PL PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WS XK YE YT ZA ZM ZW'.split(' ');
const TYPES = ['bouldering', 'top-rope', 'lead', 'auto-belay'] as Discipline[];
const OUT_TYPES = ['bouldering', 'top-rope', 'lead'] as Discipline[];

/** Add a missing gym, or an outdoor crag or area. Checks for duplicates first and saves it on this phone only: nothing is sent in, so nobody can add places to the list other climbers see. */
export function AddGym({ open, name: startName, outdoor = false, onClose, onDone }: { open: boolean; name?: string; outdoor?: boolean; onClose: () => void; onDone: (id: ID) => void }) {
  const { data, replace, gymById } = useStore();
  const toast = useToast();
  const dir = useDirectory();
  const choose = useChooseGym();
  const cur = gymById(data.settings.currentGymId);
  const blank = { name: startName ?? '', cc: cur?.country ?? 'US', city: '', region: '', address: '', website: '', disc: [] as Discipline[], lat: undefined as number | undefined, lng: undefined as number | undefined };
  const [f, setF] = useState(blank);
  const [dups, setDups] = useState<DirGym[] | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setF({ ...blank, name: startName ?? '' }); setDups(null); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const countries = useMemo(() => CODES.map((c) => ({ c, n: countryName(c) })).sort((a, b) => a.n.localeCompare(b.n)), []);

  const check = () => {
    if (!f.name.trim() || (!outdoor && !f.city.trim())) { toast(outdoor ? 'Add the area or crag’s name' : 'Add the gym’s name and city'); return; }
    if (f.website.trim() && !/^(https?:\/\/)?[^\s.]+\.[^\s]+$/.test(f.website.trim())) { toast('That website address doesn’t look right'); return; }
    const own: DirGym[] = data.customGyms.filter((g) => !!g.outdoor === outdoor).map((g) => ({ id: g.id, name: g.name, cc: g.country ?? 'US', regionCode: '', region: g.region ?? '', city: g.city, near: false, operator: '', lat: g.lat ?? null, lng: g.lng ?? null, approx: false, types: g.disciplines ?? [], verified: false, training: false, custom: true, key: normText(g.name + ' ' + g.city) }));
    const found = possibleDuplicates(outdoor ? own : [...own, ...(dir?.gyms ?? [])], { name: f.name, cc: f.cc, city: f.city, address: f.address, lat: f.lat, lng: f.lng }, (g) => gymById(g.id)?.address);
    if (found.length) setDups(found); else save();
  };
  const save = () => {
    const site = outdoor ? '' : f.website.trim();
    const r = addCustomGym(data, { name: f.name.trim(), city: f.city.trim(), state: f.cc === 'US' || f.cc === 'CA' || f.cc === 'AU' ? (f.region.trim().length <= 3 ? f.region.trim().toUpperCase() : '') : '', region: f.region.trim() || undefined, country: f.cc, address: (!outdoor && f.address.trim()) || undefined, website: site && !/^https?:/.test(site) ? 'https://' + site : site, disciplines: f.disc.length ? f.disc : null, amenities: [], lat: f.lat, lng: f.lng, outdoor: outdoor || undefined });
    replace(r.data);
    toast('Added ' + r.gym.name);
    onDone(r.gym.id);
  };
  const here = async () => {
    setBusy(true);
    try { const p = await currentPlace(); setF((x) => ({ ...x, lat: Math.round(p.lat * 1e4) / 1e4, lng: Math.round(p.lng * 1e4) / 1e4 })); } catch (e) { toast(locationMessage(e)); } finally { setBusy(false); }
  };
  const lbl = 'flex flex-col gap-1.5 text-[13px] text-muted';

  return (
    <Sheet open={open} onClose={onClose} title={dups ? 'Is it one of these?' : outdoor ? 'Climbing outdoors' : 'Add a missing gym'} footer={
      dups ? <div className="flex gap-2"><Button variant="ghost" onClick={() => setDups(null)}>Back</Button><Button variant="primary" className="flex-1" onClick={save}>No, add {f.name.trim()}</Button></div>
      : <Button variant="primary" className="w-full" onClick={check}>{outdoor ? 'Add this place' : 'Add gym'}</Button>
    }>
      {dups ? (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {dups.map((g) => <li key={g.id}><button type="button" onClick={() => void choose(g, dir, onDone)} className="flex min-h-14 w-full flex-col justify-center rounded-2xl border border-line bg-bg px-3.5 py-2 text-left"><b className="text-[15px]">{g.name}</b><span className="text-xs text-muted">{[placeLine(g), g.operator, g.custom ? 'Added by you' : ''].filter(Boolean).join(' · ')}</span></button></li>)}
        </ul>
      ) : (
        <>
          <label className={lbl}>{outdoor ? 'Area or crag' : 'Gym name'}<input className={inputCls} value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={outdoor ? 'e.g. Yosemite Valley' : undefined} /></label>
          <label className={lbl}>Country<select className={inputCls} value={f.cc} onChange={(e) => setF({ ...f, cc: e.target.value })}>{countries.map((c) => <option key={c.c} value={c.c}>{c.n}</option>)}</select></label>
          <div className="grid grid-cols-2 gap-3">
            <label className={cx(lbl, 'min-w-0')}>{outdoor ? 'Nearest town' : 'City'}<input className={inputCls} value={f.city} maxLength={60} onChange={(e) => setF({ ...f, city: e.target.value })} placeholder={outdoor ? 'Optional' : undefined} /></label>
            <label className={cx(lbl, 'min-w-0')}>State or region<input className={inputCls} value={f.region} maxLength={40} onChange={(e) => setF({ ...f, region: e.target.value })} placeholder="Optional" /></label>
          </div>
          {!outdoor && <>
          <label className={lbl}>Address (optional)<input className={inputCls} value={f.address} maxLength={120} onChange={(e) => setF({ ...f, address: e.target.value })} /></label>
          <label className={lbl}>Website (optional)<input type="url" inputMode="url" autoCapitalize="none" className={inputCls} value={f.website} maxLength={160} onChange={(e) => setF({ ...f, website: e.target.value })} placeholder="https://" /></label>
          </>}
          <div className="flex flex-col gap-2"><span className="text-[13px] text-muted">Climbing types</span><div className="flex flex-wrap gap-2">{(outdoor ? OUT_TYPES : TYPES).map((d) => <Chip key={d} selected={f.disc.includes(d)} onClick={() => setF({ ...f, disc: f.disc.includes(d) ? f.disc.filter((x) => x !== d) : [...f.disc, d] })}>{DISCIPLINE_LABEL[d]}</Chip>)}</div></div>
          {PRECISE_PLACE && <Button variant="ghost" disabled={busy} onClick={() => void here()}><LocateFixed size={18} aria-hidden="true" />{f.lat != null ? 'Position added' : busy ? 'Finding you…' : outdoor ? 'I’m here now: add its position' : 'I’m at the gym now: add its position'}</Button>}
          <p className="m-0 text-xs text-muted">{outdoor ? 'Saved on this phone only, for your own log. It isn’t added to the list other climbers see.' : 'Saved on this phone only, marked “not confirmed”. It isn’t added to the gym list other climbers see.'}</p>
          {!outdoor && f.name.trim() && <a href={gymRequestLink(f)} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center justify-center text-[13px] font-semibold text-route underline">Email us this gym to add to the list</a>}
        </>
      )}
    </Sheet>
  );
}

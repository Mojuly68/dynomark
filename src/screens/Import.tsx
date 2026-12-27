import { useMemo, useState } from 'react';
import { ArrowLeft, FileUp } from 'lucide-react';
import { useStore } from '../store/Store';
import { useToast } from '../components/Toast';
import { GymPicker } from '../components/GymPicker';
import { Button, Card, GradeBadge, H1, H2, IconButton, Segmented, inputCls } from '../components/ui';
import { FIELDS, guessDateOrder, guessMapping, parseCsv, planImport, readRows, type DateOrder, type Mapping } from '../lib/importCsv';
import { BOULDER_SYSTEMS, ROUTE_SYSTEMS, outcomeLabel, type BoulderSystem, type RouteSystem } from '../lib/grades';
import { snapshot } from '../lib/backup';
import { fmtDayYear } from '../lib/dates';
import { navigate } from '../lib/router';
import { normText } from '../lib/gymdir';
import type { ClimbType, Gym } from '../types';

const plural = (n: number, w: string) => n.toLocaleString() + ' ' + w + (n === 1 ? '' : 's');

export function Import() {
  const { data, replace, gyms, gymById } = useStore();
  const toast = useToast();
  const [file, setFile] = useState<{ name: string; head: string[]; rows: string[][] } | null>(null);
  const [map, setMap] = useState<Mapping>({});
  const [order, setOrder] = useState<DateOrder>('mdy');
  const [sure, setSure] = useState(false);
  const [route, setRoute] = useState<RouteSystem>(data.settings.gradeRoute ?? 'yds');
  const [boulder, setBoulder] = useState<BoulderSystem>(data.settings.gradeBoulder ?? 'v');
  const [type, setType] = useState<ClimbType | 'auto'>('auto');
  const [gymId, setGymId] = useState<string | null>(data.settings.currentGymId);
  const [err, setErr] = useState('');

  const pick = async (f: File) => {
    setErr('');
    if (f.size > 20e6) { setErr('That file is over 20 MB. Split it and import the parts.'); return; }
    const all = parseCsv(await f.text());
    if (all.length < 2) { setErr('No rows found. Export your climbs as CSV (not Excel or Numbers) and try again.'); return; }
    const m = guessMapping(all[0]);
    const g = m.date == null ? null : guessDateOrder(all.slice(1).map((r) => r[m.date!] ?? ''));
    setFile({ name: f.name, head: all[0], rows: all.slice(1) });
    setMap(m);
    setSure(g != null);
    setOrder(g ?? (data.settings.units === 'lb' ? 'mdy' : 'dmy'));
  };

  const ready = !!file && map.date != null && map.grade != null;
  const read = useMemo(() => (file && ready ? readRows(file.rows, { map, order, route, boulder, defaultType: type, fallbackGym: gymById(gymId)?.name ?? '' }) : null), [file, ready, map, order, route, boulder, type, gymId, gymById]);
  const plan = useMemo(() => {
    if (!read) return null;
    // Your own gyms win over the long list when two share a name.
    const mine = new Set([...data.settings.favorites, ...data.sessions.map((s) => s.gymId)]);
    const known: Gym[] = gyms.slice().sort((a, b) => Number(mine.has(b.id)) - Number(mine.has(a.id)));
    return planImport(data, read.ok, known);
  }, [read, data, gyms]);
  const unplaced = read ? read.ok.filter((r) => r.gradeIdx == null) : [];
  const slashDates = !!file && map.date != null && file.rows.some((r) => /^\s*\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}/.test(r[map.date!] ?? ''));
  const gymNames = read ? [...new Set(read.ok.map((r) => r.gym).filter(Boolean))] : [];

  const go = async () => {
    if (!plan) return;
    await snapshot(data, 'safety').catch(() => undefined);
    replace(plan.data);
    toast('Imported ' + plural(plan.added, 'climb'));
    navigate('/sessions');
  };

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center gap-3">
        <IconButton label="Back" onClick={() => navigate('/backup')}><ArrowLeft size={20} aria-hidden="true" /></IconButton>
        <H1>Import climbs</H1>
      </header>

      <Card className="flex flex-col gap-3">
        <p className="m-0 text-sm text-muted">Bring your history from another app or a spreadsheet. Export it there as a CSV file, then choose it here. It needs a date and a grade for each climb; everything else is optional. The file is read on this device and not sent anywhere.</p>
        <p className="m-0 text-sm text-muted">From Mountain Project: on the website, open your profile, then Ticks, then Export CSV.</p>
        <div><label className="relative inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-2xl bg-accent px-4 text-[15px] font-semibold text-accent-ink"><FileUp size={18} aria-hidden="true" />{file ? 'Choose another file' : 'Choose CSV file'}<input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" className="sr-only-input" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void pick(f); }} /></label></div>
        {err && <p role="alert" className="m-0 text-sm text-danger">{err}</p>}
      </Card>

      {file && (
        <>
          <Card className="flex flex-col gap-3">
            <H2 right={<span className="text-xs text-muted">{plural(file.rows.length, 'row')}</span>}>Columns</H2>
            <div className="grid gap-3 sm:grid-cols-2">
              {FIELDS.map((f) => (
                <label key={f.id} className="flex flex-col gap-1.5 text-[13px] text-muted">{f.label}{f.need ? ' (needed)' : ''}
                  <select className={inputCls} value={map[f.id] ?? ''} onChange={(e) => setMap({ ...map, [f.id]: e.target.value === '' ? undefined : Number(e.target.value) })}>
                    <option value="">Not in this file</option>
                    {file.head.map((h, i) => <option key={i} value={i}>{(h.trim() || 'Column ' + (i + 1)) + (file.rows[0]?.[i] ? ' · ' + file.rows[0][i].slice(0, 24) : '')}</option>)}
                  </select>
                </label>
              ))}
            </div>
            {!ready && <p role="status" className="m-0 text-sm text-danger">Choose the {map.date == null ? 'date' : 'grade'} column to go on.</p>}
          </Card>

          <Card className="flex flex-col gap-3">
            <H2>How to read it</H2>
            {slashDates && <div className="flex min-h-11 flex-wrap items-center justify-between gap-2"><span className="flex flex-col"><span>Dates are</span>{!sure && <span className="text-xs text-muted">These dates could be either. Check the preview below.</span>}</span><Segmented label="Date order" value={order} onChange={(v) => { setOrder(v); setSure(true); }} options={[{ value: 'mdy', label: 'Month/Day' }, { value: 'dmy', label: 'Day/Month' }]} /></div>}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-[13px] text-muted">Route grades in the file
                <select className={inputCls} value={route} onChange={(e) => setRoute(e.target.value as RouteSystem)}>{ROUTE_SYSTEMS.map((s) => <option key={s.id} value={s.id}>{s.label} · {s.note}</option>)}</select></label>
              <label className="flex flex-col gap-1.5 text-[13px] text-muted">Boulder grades in the file
                <select className={inputCls} value={boulder} onChange={(e) => setBoulder(e.target.value as BoulderSystem)}>{BOULDER_SYSTEMS.map((s) => <option key={s.id} value={s.id}>{s.label} · {s.note}</option>)}</select></label>
              <label className="flex flex-col gap-1.5 text-[13px] text-muted">When a row doesn’t say boulder or route
                <select className={inputCls} value={type} onChange={(e) => setType(e.target.value as ClimbType | 'auto')}><option value="auto">Work it out from the grade</option><option value="boulder">Boulder</option><option value="route">Route</option></select></label>
            </div>
            {(map.gym == null || (read?.ok.some((r) => !r.gym || r.gym === (gymById(gymId)?.name ?? '')) ?? false)) && <div className="flex flex-col gap-1.5"><span className="text-[13px] text-muted">Gym for rows without one</span><GymPicker compact value={gymId} onChange={setGymId} /></div>}
          </Card>

          {read && plan && (
            <Card className="flex flex-col gap-3">
              <H2>Preview</H2>
              <p className="m-0 text-sm"><b>{plural(plan.added, 'climb')}</b> in {plural(plan.sessions, 'new session')}{plan.duplicates ? ' · ' + plural(plan.duplicates, 'row') + ' already in your log' : ''}{read.skipped.length ? ' · ' + plural(read.skipped.length, 'row') + ' skipped' : ''}</p>
              {read.skipped.length > 0 && <p className="m-0 text-xs text-muted">Skipped: {read.skipped.slice(0, 5).map((s) => 'line ' + s.line + ' (' + s.why + ')').join(', ')}{read.skipped.length > 5 ? ' and more' : ''}.</p>}
              {unplaced.length > 0 && <p className="m-0 text-xs text-muted">{plural(unplaced.length, 'climb')} with a grade DYNOMARK doesn’t know ({[...new Set(unplaced.map((r) => r.grade))].slice(0, 6).join(', ')}): kept as typed, left out of grade charts.</p>}
              {plan.newGyms.length > 0 && <p className="m-0 text-xs text-muted">New gyms: {plan.newGyms.slice(0, 8).join(', ')}{plan.newGyms.length > 8 ? ' and ' + (plan.newGyms.length - 8) + ' more' : ''}. {gymNames.length > 1 ? 'To use a gym from the directory instead, star it in Gyms first, with the same name.' : ''}</p>}
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {read.ok.slice(0, 6).map((r) => (
                  <li key={r.line} className="flex items-center gap-3"><GradeBadge type={r.type} grade={r.grade} /><span className="flex min-w-0 flex-1 flex-col"><span className="truncate text-sm">{outcomeLabel(r.outcome)}{r.attempts > 1 ? ' · ' + r.attempts + ' tries' : ''}{r.name ? ' · ' + r.name : ''}</span><span className="truncate text-xs text-muted">{fmtDayYear(r.at.toISOString())} · {plan.gymOf.has(normText(r.gym)) ? r.gym : r.gym || 'Imported climbs'}</span></span></li>
                ))}
              </ul>
              <Button variant="primary" disabled={!plan.added} onClick={() => void go()}>{plan.added ? 'Import ' + plural(plan.added, 'climb') : 'Nothing new to import'}</Button>
              <p className="m-0 text-xs text-muted">A copy of your log is kept first, under Backup and restore.</p>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bluetooth, Trash2 } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useStore } from '../store/Store';
import { useToast } from '../components/Toast';
import { ChartTip } from '../components/charts';
import { Button, Card, Empty, H1, H2, IconButton, Segmented, Stat } from '../components/ui';
import { bestAverage, connectTindeq, simulatedGauge, type Gauge, type Sample } from '../lib/tindeq';
import { fromKg, round1 } from '../lib/load';
import { fmtDay, fmtDayYear } from '../lib/dates';
import { href } from '../lib/router';
import { isNative, haptic } from '../lib/native';
import { usePalette } from '../lib/theme';
import { LockLabel, usePro, useUpsell } from '../lib/pro';
import { uid } from '../store/actions';
import type { StrengthTest } from '../types';

type Hand = StrengthTest['hand'];
const HANDS: { value: Hand; label: string }[] = [{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }, { value: 'both', label: 'Both' }];
const handName = (h: Hand) => (h === 'both' ? 'Both hands' : h === 'left' ? 'Left hand' : 'Right hand');
/** A pull counts from this force; it ends once the force has stayed well under its peak. */
const START_KG = 5, RELEASE_MS = 1200;

export function Strength() {
  const { data, update } = useStore();
  const toast = useToast();
  const p = usePalette();
  const { isPro } = usePro();
  const upsell = useUpsell();
  const unit = data.settings.units;
  const show = (kg: number) => round1(fromKg(kg, unit));
  const bodyKg = data.user.weightKg;

  const [gauge, setGauge] = useState<Gauge | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [hand, setHand] = useState<Hand>('left');
  const [pulling, setPulling] = useState(false);
  const [view, setView] = useState<{ now: number; peak: number; line: Sample[] }>({ now: 0, peak: 0, line: [] });
  const [last, setLast] = useState<StrengthTest | null>(null);
  const [chartHand, setChartHand] = useState<Hand>('left');
  const run = useRef<{ samples: Sample[]; peak: number; low: number; frame: number } | null>(null);
  const gaugeRef = useRef<Gauge | null>(null);
  gaugeRef.current = gauge;

  // Leaving the screen lets go of the gauge, so it can switch itself off.
  useEffect(() => () => { const g = gaugeRef.current; if (g) void g.stop().catch(() => undefined).then(() => g.disconnect()).catch(() => undefined); }, []);

  const connect = async (make: () => Promise<Gauge> | Gauge) => {
    setBusy(true); setError('');
    try { setGauge(await make()); }
    catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      if (!/cancel/i.test(m)) setError(/needs the/.test(m) ? m : 'Couldn’t connect. Check that Bluetooth is on and the Progressor is switched on, then try again.');
    } finally { setBusy(false); }
  };
  const lost = () => { run.current = null; setPulling(false); setGauge(null); setError('The gauge disconnected. Switch it on and connect again.'); };

  const finish = async () => {
    const r = run.current;
    if (!r) return;
    run.current = null;
    cancelAnimationFrame(r.frame);
    setPulling(false);
    await gaugeRef.current?.stop().catch(() => undefined);
    if (r.peak < START_KG) { setError('No pull recorded. Zero the gauge, then pull harder than ' + show(START_KG) + ' ' + unit + '.'); return; }
    const avg = bestAverage(r.samples);
    const test: StrengthTest = { id: uid('st'), at: new Date().toISOString(), hand, peakKg: round1(r.peak), avgKg: avg == null ? undefined : round1(avg), bodyWeightKg: bodyKg };
    setLast(test);
    setChartHand(hand);
    update((d) => ({ ...d, strength: [...(d.strength ?? []), test] }));
    void haptic('success');
  };

  const begin = async () => {
    const g = gauge;
    if (!g) return;
    setError(''); setLast(null);
    const r = { samples: [] as Sample[], peak: 0, low: 0, frame: 0 };
    run.current = r;
    setView({ now: 0, peak: 0, line: [] });
    setPulling(true);
    const paint = () => {
      if (run.current !== r) return;
      r.frame = 0;
      setView({ now: r.samples.at(-1)?.kg ?? 0, peak: r.peak, line: r.samples.slice(-600) });
    };
    try {
      await g.start((s) => {
        if (run.current !== r) return;
        r.samples.push(s);
        r.peak = Math.max(r.peak, s.kg);
        const released = r.peak >= START_KG && s.kg < r.peak * 0.3;
        if (!released) r.low = 0;
        else if (!r.low) r.low = Date.now();
        else if (Date.now() - r.low >= RELEASE_MS) { void finish(); return; }
        if (!r.frame) r.frame = requestAnimationFrame(paint);
      });
    } catch {
      run.current = null; setPulling(false);
      setError('The gauge didn’t start. Disconnect and connect it again.');
    }
  };

  const tare = async () => {
    try { await gauge?.tare(); toast('Gauge zeroed'); }
    catch { setError('Couldn’t zero the gauge. Disconnect and connect it again.'); }
  };
  const disconnect = () => { void gauge?.disconnect().catch(() => undefined); setGauge(null); };

  const tests = (data.strength ?? []).slice().sort((a, b) => b.at.localeCompare(a.at));
  const series = tests.filter((t) => t.hand === chartHand).reverse().map((t) => ({ label: fmtDay(t.at), v: show(t.peakKg) }));
  const pct = (t: StrengthTest) => (t.bodyWeightKg ? Math.round((t.peakKg / t.bodyWeightKg) * 100) + '% body weight' : null);

  const max = Math.max(view.peak, 20);
  const t0 = view.line[0]?.t ?? 0, span = Math.max((view.line.at(-1)?.t ?? 0) - t0, 6);
  const path = view.line.map((s, i) => (i ? 'L' : 'M') + (((s.t - t0) / span) * 300).toFixed(1) + ' ' + (100 - (Math.max(s.kg, 0) / max) * 96).toFixed(1)).join(' ');

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <a href={href('/training')} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-route"><ArrowLeft size={15} aria-hidden="true" />Training</a>
        <H1 sub="Max pull with a Tindeq Progressor">Finger strength</H1>
      </header>

      <Card className="flex flex-col gap-3.5">
        {!gauge ? (
          <>
            <H2>Connect your gauge</H2>
            <p className="m-0 text-sm text-muted">Switch the Progressor on, then connect. DYNOMARK uses Bluetooth only while this screen is open.</p>
            {!isNative() && <p className="m-0 text-sm text-muted">Gauges connect in the iPhone and Android apps.</p>}
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" disabled={busy || !isNative()} onClick={() => connect(() => connectTindeq(lost))}><Bluetooth size={18} aria-hidden="true" />{busy ? 'Connecting…' : 'Connect Progressor'}</Button>
              {import.meta.env.DEV && <Button onClick={() => connect(simulatedGauge)}>Use simulated gauge</Button>}
            </div>
          </>
        ) : (
          <>
            <H2 right={<button type="button" disabled={pulling} className="text-[13px] font-semibold text-route disabled:opacity-40" onClick={disconnect}>Disconnect</button>}>{gauge.name}</H2>
            <Segmented label="Hand" value={hand} onChange={(h) => { if (!pulling) setHand(h); }} options={HANDS} />
            <div className="grid grid-cols-2 gap-3" aria-live="off">
              <Stat label="Now" value={show(view.now) + ' ' + unit} />
              <Stat label="Peak" tone="route" value={show(view.peak) + ' ' + unit} />
            </div>
            <svg viewBox="0 0 300 100" preserveAspectRatio="none" className="h-[140px] w-full rounded-xl bg-surface-2" role="img" aria-label="Force over time">
              <path d={path} fill="none" stroke={p.route} strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
            </svg>
            <div className="flex gap-2">
              {pulling
                ? <Button variant="primary" className="flex-1" onClick={() => void finish()}>Stop</Button>
                : <><Button variant="primary" className="flex-1" onClick={() => void begin()}>Start pull</Button><Button onClick={() => void tare()}>Zero</Button></>}
            </div>
            <p className="m-0 text-xs text-muted">{pulling ? 'Pull as hard as you can, then let go. The test ends by itself.' : 'Zero with nothing pulling. Warm up first, and stop if anything hurts.'}</p>
          </>
        )}
        {error && <p role="alert" className="m-0 text-sm text-boulder">{error}</p>}
      </Card>

      {last && (
        <Card className="flex flex-col gap-2.5">
          <H2>{handName(last.hand)}: {show(last.peakKg)} {unit}</H2>
          <p className="m-0 text-sm text-muted">{[pct(last), last.avgKg != null ? 'best 3-second average ' + show(last.avgKg) + ' ' + unit : null].filter(Boolean).join(' · ') || 'Add your weight in Profile to see this as % of body weight.'}</p>
          <p className="m-0 text-sm">Training pulls from this max: {[60, 70, 80, 90].map((n) => n + '% = ' + show(last.peakKg * n / 100) + ' ' + unit).join(' · ')}</p>
          {gauge?.simulated && <p className="m-0 text-xs text-boulder">Simulated reading, not a real pull.</p>}
        </Card>
      )}

      {tests.length === 0 ? <Empty title="No tests yet" body="Your max pulls are saved here, on this phone." /> : (
        <>
          <Card className="flex flex-col gap-3">
            <H2 right={!isPro ? <span className="text-xs text-muted"><LockLabel locked>Chart</LockLabel></span> : undefined}>Peak force over time</H2>
            {!isPro ? (
              <Button onClick={() => upsell({ title: 'Finger-strength history', body: 'Pro charts your max pull for each hand over time. Testing stays free.' })}>See the chart with Pro</Button>
            ) : (
              <>
                <Segmented size="sm" label="Hand shown" value={chartHand} onChange={setChartHand} options={HANDS} />
                {series.length === 0 ? <p className="m-0 text-sm text-muted">No tests for this hand yet.</p> : (
                  <div className="h-[200px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={series} margin={{ top: 8, right: 4, bottom: 0, left: -18 }}>
                        <CartesianGrid stroke={p.grid} vertical={false} />
                        <XAxis dataKey="label" tick={{ stroke: p.muted, fontSize: 11 }} tickLine={false} axisLine={{ stroke: p.grid }} minTickGap={24} />
                        <YAxis tick={{ stroke: p.muted, fontSize: 11 }} tickLine={false} axisLine={false} />
                        <Tooltip content={(tp: any) => <ChartTip {...tp} rows={(d: any) => [{ name: 'Peak', value: d.v + ' ' + unit, color: p.blue }]} />} />
                        <Line dataKey="v" stroke={p.blue} strokeWidth={3} dot={{ r: 3 }} isAnimationActive={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </>
            )}
          </Card>
          <section className="flex flex-col gap-2" aria-labelledby="st-h">
            <H2 id="st-h">Recent tests</H2>
            {tests.slice(0, 10).map((t) => (
              <div key={t.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-2.5">
                <span className="flex flex-1 flex-col"><b className="text-[15px]">{handName(t.hand)} · {show(t.peakKg)} {unit}</b><span className="text-xs text-muted">{[fmtDayYear(t.at), pct(t)].filter(Boolean).join(' · ')}</span></span>
                <IconButton label={'Delete test from ' + fmtDayYear(t.at)} className="h-9 w-9 bg-transparent text-muted" onClick={() => { update((d) => ({ ...d, strength: (d.strength ?? []).filter((x) => x.id !== t.id) })); toast('Test deleted', { label: 'Undo', onClick: () => update((d) => ({ ...d, strength: [...(d.strength ?? []), t] })) }); }}><Trash2 size={15} aria-hidden="true" /></IconButton>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}

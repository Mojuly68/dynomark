import { useEffect, useState } from 'react';
import { useToast } from './Toast';
import { Card, H2, Toggle } from './ui';
import { LIVE_ON, liveOff, liveStatus, setLiveOff } from '../lib/live';
import { healthAvailable, healthSince, turnHealthOff, turnHealthOn } from '../lib/health';

/** Profile: Lock Screen session, Siri and Apple Health. Only on iPhone. */
export function IphoneExtras() {
  const toast = useToast();
  const [live, setLive] = useState<{ supported: boolean; enabled: boolean } | null>(null);
  const [off, setOff] = useState(liveOff());
  const [health, setHealth] = useState(false);
  const [on, setOn] = useState(healthSince() != null);
  useEffect(() => { let alive = true; void liveStatus().then((s) => { if (alive) setLive(s); }); void healthAvailable().then((v) => { if (alive) setHealth(v); }); return () => { alive = false; }; }, []);
  if (!LIVE_ON && !health) return null;
  const toggleHealth = async (v: boolean) => {
    if (!v) { turnHealthOff(); setOn(false); toast('Off. Workouts already in Health stay there.'); return; }
    try {
      const r = await turnHealthOn();
      setOn(true);
      toast(r.canSave ? 'On. Your next session is saved to Health.' : 'Health didn’t allow saving workouts. Change it in Settings, Health, Data Access.');
    } catch { toast('Couldn’t open Apple Health.'); }
  };
  return (
    <Card className="flex flex-col gap-3">
      <H2>On your iPhone</H2>
      {live?.supported && (
        <div className="flex min-h-11 items-center justify-between gap-3"><span className="flex flex-col"><span>Session on the Lock Screen</span><span className="text-xs text-muted">{live.enabled ? 'Time, climbs, top grade and a rest timer while you climb.' : 'Live Activities are off for DYNOMARK in Settings.'}</span></span><Toggle label="Session on the Lock Screen" checked={!off && live.enabled} onChange={(v) => { setLiveOff(!v); setOff(!v); toast(v ? 'Shows with your next change in a session' : 'Off from your next change in a session'); }} /></div>
      )}
      {live?.supported && <p className="m-0 text-xs text-muted">Siri: “Log a climb in DYNOMARK”. For one press, add the Log a climb shortcut to the Action button. The widget is in your Home Screen’s widget list.</p>}
      {health && (
        <div className="flex min-h-11 items-center justify-between gap-3 border-t border-surface-2 pt-3"><span className="flex flex-col"><span>Apple Health</span><span className="text-xs text-muted">Saves finished sessions as climbing workouts and shows your heart rate on the session page. Heart rate stays in Health. Leave this off if you record climbing with the Workout app, or it counts twice.</span></span><Toggle label="Apple Health" checked={on} onChange={(v) => void toggleHealth(v)} /></div>
      )}
    </Card>
  );
}

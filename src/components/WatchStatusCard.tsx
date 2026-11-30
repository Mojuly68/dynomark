import { useEffect, useState } from 'react';
import { Watch } from 'lucide-react';
import { Card, H2 } from './ui';
import { Capacitor } from '@capacitor/core';
import { WATCH_ON, getWatchStatus, type WatchStatus } from '../lib/watch';

const ANDROID = Capacitor.getPlatform() === 'android';

/** Profile: is the watch app connected? Apple Watch on iPhone, Wear OS on Android. */
export function WatchStatusCard() {
  const [s, setS] = useState<WatchStatus | null | undefined>(undefined);
  useEffect(() => {
    if (!WATCH_ON) return;
    let on = true;
    const load = () => void getWatchStatus().then((x) => { if (on) setS(x); });
    load();
    const t = setInterval(load, 4000);
    return () => { on = false; clearInterval(t); };
  }, []);
  if (!WATCH_ON) return null;
  const line = s === undefined ? 'Checking…'
    : s === null ? 'The watch link isn’t available in this build.'
    : ANDROID ? (
      !s.supported ? 'This phone can’t connect to a Wear OS watch (Google Play services is missing).'
      : !s.paired ? 'No Wear OS watch connected to this phone.'
      : !s.installed ? 'DYNOMARK isn’t on your watch yet: open the Play Store on your watch, find DYNOMARK and install it.'
      : 'Connected. Climbs you log on the watch land in your log here.'
    )
    : !s.supported ? 'This iPhone can’t pair with an Apple Watch.'
    : !s.paired ? 'No Apple Watch paired with this iPhone.'
    : !s.installed ? 'DYNOMARK isn’t on your watch yet: open the Watch app, find DYNOMARK and tap Install.'
    : !s.activated ? 'Connecting to your watch…'
    : 'Connected. Climbs you log on the watch land in your log here.';
  return (
    <Card className="flex flex-col gap-2">
      <H2 right={<Watch size={18} aria-hidden="true" />}>{ANDROID ? 'Wear OS watch' : 'Apple Watch'}</H2>
      <p className="m-0 text-[15px]">{line}</p>
      {s?.supported && (
        <p className="m-0 font-mono text-[12px] text-muted">
          {[s.activated ? 'link on' : 'link off', s.paired ? 'paired' : 'not paired', s.installed ? 'app installed' : 'app not installed', s.reachable ? (ANDROID ? 'watch nearby' : 'watch app open') : (ANDROID ? 'watch away' : 'watch app closed'), (s.waiting ?? 0) + ' waiting'].join(' · ')}
          {s.error ? ' · ' + s.error : ''}
        </p>
      )}
    </Card>
  );
}

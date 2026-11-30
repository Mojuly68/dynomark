import { useEffect, useRef } from 'react';
import { useStore } from '../store/Store';
import { snapshot } from './backup';
import { cloudOn, cloudSync } from './cloud';
import { sweepMedia } from './media';

/** A copy of the log on this device a minute after the last change and when the app goes to the background; to iCloud Drive too when it's on. */
export function useAutoBackup() {
  const { data } = useStore();
  const ref = useRef(data);
  const dirty = useRef(false);
  const first = useRef(true);
  ref.current = data;

  useEffect(() => {
    const t = setTimeout(() => void sweepMedia(ref.current).catch(() => undefined), 20000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    // Opening the app isn't a change.
    if (first.current) { first.current = false; return; }
    dirty.current = true;
    const t = setTimeout(() => void save(ref, dirty), 60000);
    return () => clearTimeout(t);
  }, [data]);

  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') void save(ref, dirty); };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);
}

async function save(ref: { current: ReturnType<typeof useStore>['data'] }, dirty: { current: boolean }) {
  if (!dirty.current) return;
  dirty.current = false;
  await snapshot(ref.current).catch(() => undefined);
  if (cloudOn()) await cloudSync(ref.current);
}

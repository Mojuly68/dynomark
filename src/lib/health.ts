// Apple Health, opt-in (Profile). Saves finished sessions as climbing workouts and reads heart rate to show on a session's page.
// Heart rate stays in Health: it is read when a session is opened and never stored, backed up or sent. Swift: ios/App/App/HealthPlugin.swift.
import { useEffect, useState } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { useStore } from '../store/Store';
import type { Session } from '../types';

interface HealthPlugin {
  available(): Promise<{ available: boolean }>;
  authorize(): Promise<{ canSave: boolean }>;
  save(o: { id: string; start: number; end: number }): Promise<{ saved: boolean }>;
  heart(o: { start: number; end: number }): Promise<{ avg?: number; max?: number } | undefined>;
}
const Health = registerPlugin<HealthPlugin>('DynomarkHealth');
export const healthSupported = () => Capacitor.getPlatform() === 'ios' && Capacitor.isPluginAvailable('DynomarkHealth');
export const healthAvailable = async () => { if (!healthSupported()) return false; try { return (await Health.available()).available; } catch { return false; } };

const KEY = 'dynomark.health.since';
/** When it was turned on (only sessions that end after that are saved); null = off. */
export const healthSince = (): number | null => { try { const v = Number(localStorage.getItem(KEY)); return v > 0 ? v : null; } catch { return null; } };
export async function turnHealthOn(): Promise<{ canSave: boolean }> {
  const r = await Health.authorize();
  try { localStorage.setItem(KEY, String(Date.now())); } catch { /* full */ }
  return r;
}
export const turnHealthOff = () => { try { localStorage.removeItem(KEY); } catch { /* fine */ } };

/** Sessions that should go to Health now. */
export function toSave(sessions: Session[], climbCount: (id: string) => number, since: number, now = Date.now()) {
  return sessions.filter((s) => s.endedAt && !s.inHealth && !s.isDemo && Date.parse(s.endedAt) > since && Date.parse(s.endedAt) <= now + 60000 && Date.parse(s.startedAt) > since - 12 * 3600000
    && Date.parse(s.endedAt) - Date.parse(s.startedAt) >= 5 * 60000 && climbCount(s.id) > 0);
}

export function useHealthSync() {
  const { data, update } = useStore();
  useEffect(() => {
    const since = healthSince();
    if (!since || !healthSupported() || data.user.isDemo) return;
    const t = setTimeout(async () => {
      const list = toSave(data.sessions, (id) => data.climbs.filter((c) => c.sessionId === id).length, since);
      for (const s of list) {
        try {
          await Health.save({ id: s.id, start: Date.parse(s.startedAt), end: Date.parse(s.endedAt!) });
          update((d) => ({ ...d, sessions: d.sessions.map((x) => (x.id === s.id ? { ...x, inHealth: true } : x)) }));
        } catch { return; /* not allowed, or Health is locked: tried again later */ }
      }
    }, 4000);
    return () => clearTimeout(t);
  }, [data.sessions, data.climbs, data.user.isDemo, update]);
}

export function useHeart(s: Session | undefined): { avg: number; max: number } | null {
  const [h, set] = useState<{ avg: number; max: number } | null>(null);
  const key = s?.endedAt ? s.startedAt + s.endedAt : '';
  useEffect(() => {
    let on = true;
    set(null);
    if (s?.endedAt && !s.isDemo && healthSince() && healthSupported()) {
      void Health.heart({ start: Date.parse(s.startedAt), end: Date.parse(s.endedAt) }).then((r) => { if (on && r?.avg && r.max) set({ avg: r.avg, max: r.max }); }).catch(() => undefined);
    }
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return h;
}

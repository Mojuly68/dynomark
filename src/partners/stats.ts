// Stats from the climber's own DYNOMARK log, offered for the partner profile. Read-only: nothing here changes the
// log or the Progress screens. Values are copied into the profile only when the climber switches a stat on and saves.
import type { AppData } from '../types';
import { isSend } from '../lib/grades';
import type { LogStat, LogValues } from './model';

export function logValues(d: AppData, now = Date.now()): LogValues {
  const sends = d.climbs.filter((c) => isSend(c.outcome) && c.gradeIdx != null);
  const top = (type: 'route' | 'boulder', since = 0) => {
    const g = sends.filter((c) => c.type === type && Date.parse(c.at) >= since).map((c) => c.gradeIdx as number);
    return g.length ? Math.max(...g) : undefined;
  };
  const recent = now - 60 * 864e5, eight = now - 56 * 864e5;
  const allSends = d.climbs.filter((c) => isSend(c.outcome));
  const flashes = allSends.filter((c) => c.outcome === 'flash' || c.outcome === 'onsight').length;
  const out: LogValues = {
    topRoute: top('route'), topBoulder: top('boulder'),
    recentRoute: top('route', recent), recentBoulder: top('boulder', recent),
    sessions: d.sessions.length,
    perWeek: Math.round((d.sessions.filter((s) => Date.parse(s.startedAt) >= eight).length / 8) * 10) / 10,
    flashRate: allSends.length >= 10 ? Math.round((flashes / allSends.length) * 100) : undefined,
    projects: d.projects.filter((p) => p.status === 'active').length,
  };
  (Object.keys(out) as LogStat[]).forEach((k) => { if (out[k] == null) delete out[k]; });
  return out;
}

/** Only the stats the climber switched on. */
export const sharedValues = (all: LogValues, share: Partial<Record<LogStat, boolean>>): LogValues =>
  Object.fromEntries(Object.entries(all).filter(([k]) => share[k as LogStat])) as LogValues;

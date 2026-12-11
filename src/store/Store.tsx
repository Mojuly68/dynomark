import { syncStatusBar } from '../lib/native';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AppData, Gym, GymOverride, ID } from '../types';
import { DIRECTORY } from '../data/gyms';
import { createEmptyData } from '../data/demo';
import { localStore, type DataStore } from './storage';
import { normalize } from './actions';
import { dayKey } from '../lib/dates';
import { setGradeSystems } from '../lib/grades';
import { markInstall } from '../lib/membership';
import { useResolvedTheme } from '../lib/theme';

interface StoreValue {
  data: AppData;
  update: (fn: (d: AppData) => AppData) => void;
  replace: (d: AppData) => void;
  gyms: Gym[];
  gymById: (id: ID | null | undefined) => Gym | undefined;
  override: (id: ID) => GymOverride;
  /** The last change couldn't be saved on this device. */
  saveFailed: boolean;
}

const Ctx = createContext<StoreValue | null>(null);

export function StoreProvider({ children, store = localStore }: { children: ReactNode; store?: DataStore }) {
  const [data, setData] = useState<AppData>(() => {
    const saved = store.load();
    markInstall(!!saved);
    // New installs start with an empty log and no name; the demo account is one tap away in Profile.
    const d = normalize(saved ?? createEmptyData(''));
    // A new day starts at the default gym (a session still running keeps its own).
    const def = d.settings.defaultGymId, last = d.sessions.reduce((m, s) => (s.startedAt > m ? s.startedAt : m), '');
    return def && !d.activeSessionId && def !== d.settings.currentGymId && (!last || dayKey(last) !== dayKey(new Date())) ? { ...d, settings: { ...d.settings, currentGymId: def } } : d;
  });
  // Before children render: every grade label on screen follows the setting.
  setGradeSystems(data.settings.gradeRoute, data.settings.gradeBoulder);
  const first = useRef(true);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    if (first.current) { first.current = false; setSaveFailed(!store.save(data)); return; }
    const t = setTimeout(() => setSaveFailed(!store.save(data)), 250);
    return () => clearTimeout(t);
  }, [data, store]);

  const theme = useResolvedTheme(data.settings.theme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    void syncStatusBar(theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#F3F2ED' : '#111214');
  }, [theme]);

  const update = useCallback((fn: (d: AppData) => AppData) => setData((d) => fn(d)), []);
  const replace = useCallback((d: AppData) => setData(d), []);
  // The gyms this climber can meet without loading the worldwide list: the original US list, their own and saved ones.
  const gyms = useMemo(() => {
    const saved = data.savedGyms ?? [], ids = new Set(saved.map((g) => g.id));
    return [...DIRECTORY.filter((g) => !ids.has(g.id)), ...saved, ...data.customGyms];
  }, [data.customGyms, data.savedGyms]);
  const map = useMemo(() => new Map(gyms.map((g) => [g.id, g])), [gyms]);
  const value = useMemo<StoreValue>(() => ({
    data, update, replace, gyms, saveFailed,
    gymById: (id) => (id ? map.get(id) : undefined),
    override: (id) => data.gymOverrides[id] ?? {},
  }), [data, update, replace, gyms, map, saveFailed]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore outside StoreProvider');
  return v;
}

/** Disciplines to show for a gym: the climber's own edit wins, then the gym site. */
export function gymDisciplines(g: Gym, o: GymOverride) {
  if (o.disciplines) return { list: o.disciplines, source: 'user' as const };
  if (g.disciplines) return { list: g.disciplines, source: 'gym-site' as const };
  return { list: [] as string[], source: null };
}

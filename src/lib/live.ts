// Lock Screen session (Live Activity), Home Screen widget, Siri, Shortcuts and the Action button. iPhone only.
// Native side: ios/App/App/LiveSessionPlugin.swift, Shared.swift and ios/App/DynomarkWidgets.
// Climbs logged outside the app wait in a shared inbox and are saved with the same code as watch climbs (lib/watch.ts).
import { useEffect, useRef } from 'react';
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { useStore } from '../store/Store';
import { inboxRendered, saveInbox, type WatchItem } from './watch';
import { gradeLabel, gradeLabelStd, gradesFor, isSend, outcomeLabel, showGrade } from './grades';
import { streaks, totals } from './stats';
import { startOfMonth, startOfWeek } from './dates';
import { navigate } from './router';
import type { AppData } from '../types';

interface LiveSessionPlugin {
  update(o: { json?: string }): Promise<void>;
  widget(o: { json: string }): Promise<void>;
  rest(o: { seconds: number }): Promise<void>;
  pending(): Promise<{ items: WatchItem[] }>;
  ack(o: { ids: string[] }): Promise<void>;
  status(): Promise<{ supported: boolean; enabled: boolean }>;
  addListener(e: 'inbox', fn: () => void): Promise<PluginListenerHandle>;
}
const Live = registerPlugin<LiveSessionPlugin>('LiveSession');
export const LIVE_ON = Capacitor.getPlatform() === 'ios' && Capacitor.isPluginAvailable('LiveSession');

const OFF = 'dynomark.live.off';
export const liveOff = () => { try { return localStorage.getItem(OFF) === '1'; } catch { return false; } };
export const setLiveOff = (v: boolean) => { try { if (v) localStorage.setItem(OFF, '1'); else localStorage.removeItem(OFF); } catch { /* full */ } };
export const liveStatus = async () => { if (!LIVE_ON) return null; try { return await Live.status(); } catch { return null; } };

/** Train's rest countdown, on the Lock Screen too while a climbing session is showing there. 0 = stopped. */
export const liveRest = (seconds: number) => { if (LIVE_ON) Live.rest({ seconds }).catch(() => undefined); };

/** The running session as the Lock Screen shows it; null when there is none. */
export function liveState(d: AppData, gym: string | undefined) {
  const s = d.activeSessionId ? d.sessions.find((x) => x.id === d.activeSessionId) : undefined;
  if (!s) return null;
  const cs = d.climbs.filter((c) => c.sessionId === s.id).sort((a, b) => a.at.localeCompare(b.at));
  const sends = cs.filter((c) => isSend(c.outcome));
  const t = totals(sends, 1);
  const last = cs.filter((c) => c.gradeIdx != null).at(-1);
  return {
    id: s.id, gym: gym ?? 'Climbing', startedAt: Date.parse(s.startedAt), climbs: cs.length, sends: sends.length,
    top: t.topBoulder != null ? gradeLabel('boulder', t.topBoulder) : gradeLabel('route', t.topRoute),
    last: last ? { type: last.type, grade: gradeLabelStd(last.type, last.gradeIdx), outcome: last.outcome, attempts: last.attempts, label: showGrade(last.type, last.grade) + ' ' + outcomeLabel(last.outcome) } : undefined,
  };
}

export function widgetState(d: AppData, now = new Date()) {
  const week = startOfWeek(now), month = startOfMonth(now);
  const cs = d.climbs.filter((c) => new Date(c.at) >= week);
  const t = totals(d.climbs.filter((c) => new Date(c.at) >= month), 0);
  const labels = (k: 'boulder' | 'route') => gradesFor(k).map((_, i) => gradeLabel(k, i));
  return {
    weekStart: week.getTime(), weekClimbs: cs.length, weekSessions: d.sessions.filter((s) => new Date(s.startedAt) >= week).length, streak: streaks(d.sessions, now).current,
    topBoulder: gradeLabel('boulder', t.topBoulder), topRoute: gradeLabel('route', t.topRoute),
    monthEnd: new Date(month.getFullYear(), month.getMonth() + 1, 1).getTime(),
    hasGym: !!(d.settings.currentGymId ?? d.sessions.at(-1)?.gymId),
    boulderLabels: labels('boulder'), routeLabels: labels('route'), boulderGrades: gradesFor('boulder'), routeGrades: gradesFor('route'),
  };
}

/** Mount once inside the store. */
export function useLiveSession() {
  const { data, replace, gymById } = useStore();
  const ref = useRef(data);
  ref.current = data;
  const gymName = gymById(data.sessions.find((s) => s.id === data.activeSessionId)?.gymId)?.name;
  const live = LIVE_ON && !liveOff() ? liveState(data, gymName) : null;
  const liveJson = live ? JSON.stringify(live) : '';
  const widgetJson = LIVE_ON ? JSON.stringify(widgetState(data)) : '';
  const liveRef = useRef(liveJson);
  liveRef.current = liveJson;
  useEffect(() => { inboxRendered(); }, [data]);

  useEffect(() => {
    if (!LIVE_ON) return;
    let busy = false, again = false;
    const drain = async () => {
      // A second tap on the Lock Screen can arrive while the first is still being saved.
      if (busy) { again = true; return; }
      busy = true;
      do {
        again = false;
        try {
          const { items } = await Live.pending();
          if (items?.length) {
            const done = saveInbox(ref.current, items, replace);
            if (done.length) await Live.ack({ ids: done });
          }
        } catch { /* older build */ }
      } while (again);
      busy = false;
      // A session may have been started while the Lock Screen card couldn't be (app in the background). Sent once the
      // screen has caught up with what was just saved, so an older count never goes back to the Lock Screen.
      setTimeout(() => { Live.update(liveRef.current ? { json: liveRef.current } : {}).catch(() => undefined); }, 300);
    };
    void drain();
    const handles: (PluginListenerHandle | undefined)[] = [];
    Live.addListener('inbox', () => void drain()).then((h) => handles.push(h)).catch(() => undefined);
    // Tapping the widget or the Lock Screen card opens the Log screen.
    const open = (url?: string) => { if (url?.startsWith('dynomark://log')) navigate('/log'); };
    void import('@capacitor/app').then(async ({ App }) => {
      handles.push(await App.addListener('appUrlOpen', (e) => open(e.url)));
      open((await App.getLaunchUrl())?.url);
    }).catch(() => undefined);
    const onVisible = () => { if (document.visibilityState === 'visible') void drain(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { handles.forEach((h) => void h?.remove()); document.removeEventListener('visibilitychange', onVisible); };
  }, [replace]);

  useEffect(() => {
    if (!LIVE_ON) return;
    const t = setTimeout(() => { Live.update(liveJson ? { json: liveJson } : {}).catch(() => undefined); }, 250);
    return () => clearTimeout(t);
  }, [liveJson]);
  useEffect(() => {
    if (!LIVE_ON || !widgetJson) return;
    const t = setTimeout(() => { Live.widget({ json: widgetJson }).catch(() => undefined); }, 1000);
    return () => clearTimeout(t);
  }, [widgetJson]);
}

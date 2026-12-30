// Watch link: Apple Watch on iPhone, Wear OS on Android (see WATCH_ON). The watch app (ios/App/DynomarkWatch) logs climbs; the native WatchBridge
// plugin (ios/App/App/WatchBridge.swift) keeps them in an inbox until this code has saved them with the same
// logClimb() as the Log screen, so sessions, projects and stats behave exactly as if logged on the phone.
// The other way, a small context (current gym, working grades, today's session) goes to the watch.
import { useEffect, useRef } from 'react';
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { useStore } from '../store/Store';
import { deleteClimb, finishSession, logClimb } from '../store/actions';
import { gradeIndex, gradeLabel, gradeLabelStd, gradesFor, isSend } from './grades';
import { workingGrade } from './warmup';
import type { AppData, ClimbType, Outcome } from '../types';

export interface WatchItem { id: string; kind?: string; type?: string; grade?: string; outcome?: string; attempts?: number; at?: string; target?: string }
interface WatchBridgePlugin {
  pending(): Promise<{ items: WatchItem[] }>;
  ack(o: { ids: string[] }): Promise<void>;
  sendContext(o: { json: string }): Promise<void>;
  status(): Promise<WatchStatus>;
  addListener(e: 'inbox', fn: () => void): Promise<PluginListenerHandle>;
}

export interface WatchStatus { supported: boolean; activated?: boolean; paired?: boolean; installed?: boolean; reachable?: boolean; waiting?: number; error?: string }

const WatchBridge = registerPlugin<WatchBridgePlugin>('WatchBridge');

export async function getWatchStatus(): Promise<WatchStatus | null> {
  if (!WATCH_ON) return null;
  try { return await WatchBridge.status(); } catch { return null; }
}
// iPhone: Apple Watch (ios/App/App/WatchBridge.swift). Android: Wear OS (android/app/.../WatchBridgePlugin.java), same plugin API.
export const WATCH_ON = Capacitor.getPlatform() === 'ios' || Capacitor.getPlatform() === 'android';

const MAP_KEY = 'dynomark.watch.map'; // watch climb id -> phone climb id (for undo), last 200
const readMap = (): [string, string][] => { try { return JSON.parse(localStorage.getItem(MAP_KEY) || '[]'); } catch { return []; } };
const writeMap = (m: [string, string][]) => { try { localStorage.setItem(MAP_KEY, JSON.stringify(m.slice(-200))); } catch { /* ignore */ } };

const BOULDER_OUT: Outcome[] = ['flash', 'sent', 'project', 'repeat'];
const ROUTE_OUT: Outcome[] = ['onsight', 'flash', 'redpoint', 'project', 'repeat'];

/** Apply watch items to the data. Returns the new data and the ids to acknowledge (items that can't be saved yet stay). */
export function applyWatchItems(d: AppData, items: WatchItem[], now = new Date()): { data: AppData; done: string[] } {
  let data = d;
  const done: string[] = [];
  const map = readMap();
  for (const it of items) {
    if (!it.id) continue;
    if (it.kind === 'climb') {
      if (map.some(([w]) => w === it.id)) { done.push(it.id); continue; }
      const type: ClimbType = it.type === 'route' ? 'route' : 'boulder';
      const grade = String(it.grade ?? '');
      const outcome = it.outcome as Outcome;
      if (gradeIndex(type, grade) == null || !(type === 'boulder' ? BOULDER_OUT : ROUTE_OUT).includes(outcome)) { done.push(it.id); continue; }
      const last = data.sessions[data.sessions.length - 1];
      const gymId = data.settings.currentGymId ?? last?.gymId ?? null;
      if (!gymId) continue; // no gym yet: keep it waiting
      const at = it.at && !Number.isNaN(Date.parse(it.at)) ? it.at : now.toISOString();
      const r = logClimb(data, { gymId, type, grade, gradeIdx: gradeIndex(type, grade), outcome, attempts: Math.max(1, Math.min(99, Number(it.attempts) || 1)), styles: [], at }, now);
      data = r.data;
      map.push([it.id, r.climb.id]);
      done.push(it.id);
    } else if (it.kind === 'undo') {
      const hit = map.find(([w]) => w === it.target);
      if (hit) data = deleteClimb(data, hit[1]).data;
      done.push(it.id);
    } else if (it.kind === 'end') {
      // The session ended when the climber pressed End, not when the phone app was next opened.
      const at = it.at && !Number.isNaN(Date.parse(it.at)) ? new Date(Math.min(Date.parse(it.at), now.getTime())) : now;
      const open = data.activeSessionId ? data.sessions.find((x) => x.id === data.activeSessionId) : undefined;
      if (!open || Date.parse(open.startedAt) <= at.getTime()) data = finishSession(data, at).data;
      done.push(it.id);
    } else {
      done.push(it.id);
    }
  }
  writeMap(map);
  return { data, done };
}

// The watch and the iPhone (Siri, Lock Screen buttons) each have their own inbox, read on their own. The second one
// has to build on what the first just saved, not on the data of the last render, or the first one's climbs are lost.
let saved: { from: AppData; to: AppData } | null = null;
/** The screen has caught up: its data is the newest again. */
export const inboxRendered = () => { saved = null; };
/** Save inbox items on top of the newest data. Returns the ids to acknowledge. */
export function saveInbox(current: AppData, items: WatchItem[], replace: (d: AppData) => void, now = new Date()): string[] {
  const base = saved?.from === current ? saved.to : current;
  const r = applyWatchItems(base, items, now);
  if (r.data !== base) { saved = { from: current, to: r.data }; replace(r.data); }
  return r.done;
}

export function watchContext(d: AppData, gymName: string | undefined, now = new Date(), outdoor = false) {
  const s = d.activeSessionId ? d.sessions.find((x) => x.id === d.activeSessionId) : undefined;
  const cs = s ? d.climbs.filter((c) => c.sessionId === s.id) : [];
  const sends = cs.filter((c) => isSend(c.outcome));
  const topIdx = Math.max(-1, ...sends.filter((c) => c.type === 'boulder' && c.gradeIdx != null).map((c) => c.gradeIdx as number));
  const kg = d.user.weightKg;
  const bodyWeight = kg ? Math.round((d.settings.units === 'kg' ? kg : kg * 2.20462) * 10) / 10 : undefined;
  const ctx: Record<string, unknown> = {
    hasGym: !!(d.settings.currentGymId ?? d.sessions[d.sessions.length - 1]?.gymId),
    units: d.settings.units,
    sends: sends.length,
    climbs: cs.length,
    watchIds: readMap().slice(-50).map(([w]) => w),
  };
  if (gymName) ctx.gym = gymName;
  if (gymName && outdoor) ctx.outdoor = true; // an outdoor crag or area: the watch shows a mountain
  if (bodyWeight) ctx.bodyWeight = bodyWeight;
  const b = workingGrade(d.climbs, 'boulder', now), r = workingGrade(d.climbs, 'route', now);
  if (b != null) ctx.boulderIdx = b;
  if (r != null) ctx.routeIdx = r;
  if (s) ctx.sessionStart = Date.parse(s.startedAt);
  if (topIdx >= 0) ctx.top = gradeLabelStd('boulder', topIdx); // the watch turns it into its own labels
  // How the watch should show its V and YDS lists (it still sends the V or YDS label).
  if (d.settings.gradeBoulder === 'font') ctx.boulderLabels = gradesFor('boulder').map((_, i) => gradeLabel('boulder', i));
  if (d.settings.gradeRoute && d.settings.gradeRoute !== 'yds') ctx.routeLabels = gradesFor('route').map((_, i) => gradeLabel('route', i));
  return ctx;
}

/** Mount once inside the store: saves climbs from the watch and keeps the watch's context current. */
export function useWatchSync() {
  const { data, replace, gymById } = useStore();
  const ref = useRef(data);
  ref.current = data;
  const place = gymById(data.settings.currentGymId ?? data.sessions[data.sessions.length - 1]?.gymId);
  const json = WATCH_ON ? JSON.stringify(watchContext(data, place?.name, undefined, !!place?.outdoor)) : '';
  const jsonRef = useRef(json);
  jsonRef.current = json;
  useEffect(() => { inboxRendered(); }, [data]);

  useEffect(() => {
    if (!WATCH_ON) return;
    let busy = false;
    const drain = async () => {
      if (busy) return;
      busy = true;
      try {
        const { items } = await WatchBridge.pending();
        if (items?.length) {
          const done = saveInbox(ref.current, items, replace);
          if (done.length) await WatchBridge.ack({ ids: done });
        }
      } catch { /* plugin missing (older build) or watch not set up */ }
      // Send the context again too: the link may have come up since the last change.
      if (jsonRef.current) WatchBridge.sendContext({ json: jsonRef.current }).catch(() => {});
      busy = false;
    };
    void drain();
    let h: PluginListenerHandle | undefined;
    WatchBridge.addListener('inbox', () => void drain()).then((x) => { h = x; }).catch(() => {});
    const onVisible = () => { if (document.visibilityState === 'visible') void drain(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { void h?.remove(); document.removeEventListener('visibilitychange', onVisible); };
  }, [replace]);

  useEffect(() => {
    if (!WATCH_ON || !json) return;
    WatchBridge.sendContext({ json }).catch(() => {});
  }, [json]);
}

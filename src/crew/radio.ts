// Crew nearby, over Bluetooth, while the app is open. The phone sends out a random code from the server and listens for
// other codes; the server says who they are. No names or accounts over the air, and no location.
// iPhone: ios/App/App/Nearby.swift. Android 12 and later: NearbyPlugin.java, same service id, so the two find each other.
// A phone without the plugin (older Android) and browsers can't do this.
import { Capacitor, registerPlugin } from '@capacitor/core';

export type RadioState = 'on' | 'off' | 'denied' | 'unsupported';

interface NearbyPlugin {
  /** Starts (or changes the code). Asks for Bluetooth the first time. */
  start(o: { code: string }): Promise<{ state: RadioState }>;
  stop(): Promise<void>;
  addListener(name: 'seen', fn: (e: { codes: string[] }) => void): Promise<{ remove: () => Promise<void> }>;
  addListener(name: 'state', fn: (e: { state: RadioState }) => void): Promise<{ remove: () => Promise<void> }>;
}

export const hasRadio = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('Nearby');

let plugin: NearbyPlugin | null = null;
const native = (): NearbyPlugin => (plugin ??= registerPlugin<NearbyPlugin>('Nearby'));

export interface Radio { start(code: string): Promise<RadioState>; stop(): void }

/** `onSeen` gets every code heard in the last few seconds, again and again, so people who leave drop out. */
export function openRadio(onSeen: (codes: string[]) => void, onState: (s: RadioState) => void, demo: boolean): Radio {
  if (demo) {
    let t: ReturnType<typeof setInterval> | undefined;
    return {
      async start() { clearInterval(t); t = setInterval(() => onSeen(['d-priya', 'd-mei', 'd-luis']), 1500); return 'on'; },
      stop() { clearInterval(t); },
    };
  }
  if (!hasRadio()) return { start: async () => 'unsupported', stop() { /* nothing runs */ } };
  const handles: { remove: () => Promise<void> }[] = [];
  let closed = false;
  const keep = (h: { remove: () => Promise<void> }) => { if (closed) void h.remove(); else handles.push(h); };
  void native().addListener('seen', (e) => { if (!closed) onSeen(e.codes); }).then(keep, () => undefined);
  void native().addListener('state', (e) => { if (!closed) onState(e.state); }).then(keep, () => undefined);
  return {
    async start(code) { try { return (await native().start({ code })).state; } catch { return 'unsupported'; } },
    stop() {
      closed = true;
      handles.forEach((h) => void h.remove());
      void native().stop().catch(() => undefined);
    },
  };
}

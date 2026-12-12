// Find partners on top of Crew. Two implementations, like Crew: a demo with sample climbers on this device
// (labelled "Sample" everywhere) and Supabase. Store builds only switch it on once the migration has run.
import { useEffect, useState } from 'react';
import { CREW_MODE, useCrew } from '../crew/CrewProvider';
import type { Climber, Discipline, Invite, InviteStatus, PartnerProfile } from './model';

/** Off in store builds until supabase/migrations/20261208000000_crew_partners.sql has run (VITE_PARTNERS=true). */
export const PARTNERS_ON = CREW_MODE === 'demo' || (CREW_MODE === 'live' && import.meta.env.VITE_PARTNERS === 'true');

export interface FindQuery { near?: { lat: number; lng: number }; maxKm: number; page: number; /** A background check: don't mark me as recently active. */ quiet?: boolean }

export interface PartnerApi {
  mode: 'live' | 'demo';
  /** My partner profile, or null if I haven't started one. */
  mine(): Promise<PartnerProfile | null>;
  save(p: PartnerProfile): Promise<void>;
  /** Listed climbers (18+, not blocked either way), closest first, 20 per page. Only sections they show to me. */
  find(q: FindQuery): Promise<{ climbers: Climber[]; more: boolean }>;
  /** One climber's profile as I'm allowed to see it, or null if hidden or blocked. */
  climber(id: string): Promise<Climber | null>;
  /** Connection request with one of the fixed intro lines (INTROS). Accepting uses Crew's accept. */
  request(id: string, intro: number | null): Promise<void>;
  /** Requests sent to me with their intro lines. */
  requests(): Promise<Climber[]>;
  invites(): Promise<Invite[]>;
  invite(to: string, i: { gym: { id: string; name: string }; at: string; durationMin: number; discipline: Discipline; note?: number }): Promise<void>;
  answer(id: string, status: Exclude<InviteStatus, 'pending'>): Promise<void>;
  reply(id: string, code: number): Promise<void>;
  /** Invites I haven't opened since they changed. */
  unread(): Promise<number>;
  markRead(ids: string[]): Promise<void>;
  /** Saved climbers (favorites), on this device. */
  saved(): string[];
  setSaved(id: string, on: boolean): void;
}

let cached: Promise<PartnerApi> | null = null;
async function make(): Promise<PartnerApi> {
  if (CREW_MODE === 'live') return (await import('./live')).livePartners();
  return (await import('./demo')).demoPartners();
}

/** The partner API once Crew is signed in, otherwise null. */
export function usePartners(): PartnerApi | null {
  const crew = useCrew();
  const [api, setApi] = useState<PartnerApi | null>(null);
  const ready = !!crew && crew.status === 'ready' && PARTNERS_ON;
  useEffect(() => {
    if (!ready) { setApi(null); return; }
    let alive = true;
    (cached ??= make()).then((a) => { if (alive) setApi(a); }).catch(() => { cached = null; });
    return () => { alive = false; };
  }, [ready]);
  return api;
}

/** Send a connection request with an intro line. Live: one row in friendships. Demo: the demo Crew keeps the relation. */
export async function connect(partners: PartnerApi, crewRequest: (id: string) => Promise<void>, id: string, intro: number | null) {
  await partners.request(id, intro);
  if (partners.mode === 'demo') await crewRequest(id);
}

// Saved climbers live on this device only.
const SAVED = 'dynomark.partners.saved';
export const readSaved = (): string[] => { try { return JSON.parse(localStorage.getItem(SAVED) ?? '[]'); } catch { return []; } };
export const writeSaved = (id: string, on: boolean) => {
  const s = new Set(readSaved());
  if (on) s.add(id); else s.delete(id);
  try { localStorage.setItem(SAVED, JSON.stringify([...s])); } catch { /* ignore */ }
};

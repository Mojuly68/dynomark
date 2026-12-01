// Wall height climbed, for Crew challenges.
import type { AppData } from '../types';
import { isSend } from './grades';

/** The wall height setting shows once Crew challenges are out (migration 20261202000000_crew_plans_challenges.sql). */
export const CHALLENGES_OUT = false;

export const BOULDER_M = 4, ROUTE_M = 12;

/** Metres of wall in sends between two times, rounded. Uses the gym's own route height when the climber set it. */
export function metresBetween(d: AppData, from: string, to: string): number {
  const a = Date.parse(from), b = Date.parse(to);
  return Math.min(20000, Math.round(d.climbs.reduce((m, c) => {
    const t = Date.parse(c.at);
    return t < a || t > b || !isSend(c.outcome) ? m : m + (c.type === 'boulder' ? BOULDER_M : d.gymOverrides[c.gymId]?.wallM ?? ROUTE_M);
  }, 0)));
}

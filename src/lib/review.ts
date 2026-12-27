import { Capacitor, registerPlugin } from '@capacitor/core';
import type { AppData } from '../types';
import { AMAZON } from './store';

/**
 * The store's rating prompt (Apple or Google Play), asked at a happy moment: when the climber closes a project-send celebration.
 * Apple decides whether the prompt actually appears (at most 3 times a year per person) and never shows it
 * in TestFlight. Our own rules on top, so it never nags:
 *  - the iPhone and Android apps only (the web version does nothing),
 *  - asked after a project send or after finishing a session that had a flash, onsight or send,
 *  - a real log, not the demo account, with at least 5 sessions,
 *  - installed at least 3 days ago,
 *  - asked at most once every 120 days.
 * The native side is `ReviewPlugin`: ios/App/App/SceneDelegate.swift and android/.../ReviewPlugin.java.
 */
const Review = registerPlugin<{ request(): Promise<void> }>('Review');

/** The "Rate DYNOMARK" button opens the store page: Apple's pop-up may silently not appear, so it can't sit behind a button. */
export const STORE_REVIEW_URL = AMAZON
  ? 'https://www.amazon.com/gp/mas/dl/android?p=com.studiovektor.dynomark'
  : Capacitor.getPlatform() === 'android'
  ? 'https://play.google.com/store/apps/details?id=com.studiovektor.dynomark'
  : 'https://apps.apple.com/app/id6838461384?action=write-review';

const KEY = 'dynomark.review';
const INSTALL_KEY = 'dynomark.install';
const DAY = 86_400_000;
const MIN_SESSIONS = 5;
const MIN_INSTALL_DAYS = 3;
const MIN_GAP_DAYS = 120;

export function reviewDue(data: Pick<AppData, 'user' | 'sessions'>, now = Date.now(), store: Pick<Storage, 'getItem'> = localStorage): boolean {
  // Google's rating pop-up doesn't exist on Amazon devices; the "Rate DYNOMARK" button still works there.
  if (AMAZON || data.user.isDemo) return false;
  if (data.sessions.filter((s) => !s.isDemo).length < MIN_SESSIONS) return false;
  try {
    const installed = Date.parse(JSON.parse(store.getItem(INSTALL_KEY) || '{}').at ?? '');
    if (!Number.isFinite(installed) || now - installed < MIN_INSTALL_DAYS * DAY) return false;
    const last = Date.parse(store.getItem(KEY) ?? '');
    if (Number.isFinite(last) && now - last < MIN_GAP_DAYS * DAY) return false;
  } catch {
    return false;
  }
  return true;
}

/** Call when a celebration closes. Safe everywhere: a no-op outside the phone apps. */
export function maybeAskForReview(data: Pick<AppData, 'user' | 'sessions'>) {
  if (!Capacitor.isNativePlatform()) return;
  if (!reviewDue(data)) return;
  try { localStorage.setItem(KEY, new Date().toISOString()); } catch { return; }
  // Let the celebration finish closing first, so the prompt doesn't land on top of it.
  setTimeout(() => { Review.request().catch(() => {}); }, 700);
}

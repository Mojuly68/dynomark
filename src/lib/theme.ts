import { useSyncExternalStore } from 'react';
import { useStore } from '../store/Store';
import type { AppData } from '../types';

const lightQuery = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null);

/** The theme actually shown: 'system' resolves to the phone's setting and updates when it changes. */
export function useResolvedTheme(theme: AppData['settings']['theme']): 'dark' | 'light' {
  const phoneLight = useSyncExternalStore(
    (changed) => { const q = lightQuery(); q?.addEventListener('change', changed); return () => q?.removeEventListener('change', changed); },
    () => !!lightQuery()?.matches,
  );
  return theme === 'system' ? (phoneLight ? 'light' : 'dark') : theme;
}

/** Hex palette for SVG charts (SVG attributes can't read CSS variables reliably). */
export function usePalette() {
  const { data } = useStore();
  const light = useResolvedTheme(data.settings.theme) === 'light';
  return light
    ? { route: '#4A7300', boulder: '#C2560F', blue: '#2F6FD6', ink: '#141517', muted: '#5B5E65', grid: '#D6D5CE', surface: '#FFFFFF', unsent: '#B9B8B1', heat: ['#E4E3DC', '#C9E58A', '#8DB21F', '#4A7300'] }
    : { route: '#C6F432', boulder: '#FF8A3D', blue: '#7FB2FF', ink: '#F2F1EC', muted: '#9A9CA3', grid: '#2E3035', surface: '#1A1B1E', unsent: '#4A4D54', heat: ['#25272B', '#4A5A17', '#8DB21F', '#C6F432'] };
}

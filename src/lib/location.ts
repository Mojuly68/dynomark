// Where the climber is, only when they tap Nearby (or "I'm here"). Used on this device and never stored or sent.
import { Capacitor, registerPlugin } from '@capacitor/core';

interface GymLocationPlugin { current(): Promise<{ lat: number; lng: number }> }
// iPhone: GymLocationPlugin in ios/App/App/GymLocation.swift, so iOS asks once, in the app's own words.
// Android: GymLocationPlugin.java, approximate location only.
const GymLocation = registerPlugin<GymLocationPlugin>('GymLocation');

export type Place = { lat: number; lng: number };
/** Android asks for approximate location only (off by up to a few km): enough for Nearby, not for a gym's own position. */
export const PRECISE_PLACE = Capacitor.getPlatform() !== 'android';

export type LocationError = 'denied' | 'unavailable';

export async function currentPlace(): Promise<Place> {
  if (Capacitor.getPlatform() !== 'web') {
    try { return await GymLocation.current(); }
    catch (e) { throw (String((e as { code?: string; message?: string })?.code ?? (e as Error)?.message).includes('denied') ? 'denied' : 'unavailable') as LocationError; }
  }
  if (!('geolocation' in navigator)) throw 'unavailable' as LocationError;
  return new Promise((ok, no) => {
    navigator.geolocation.getCurrentPosition(
      (p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (e) => no((e.code === 1 ? 'denied' : 'unavailable') as LocationError),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 },
    );
  });
}

export const locationMessage = (e: unknown) => (e === 'denied' ? 'Location is off for DYNOMARK. Turn it on in Settings, or browse by country.' : 'Your location isn’t available right now. Browse by country instead.');

/**
 * Tindeq Progressor over Bluetooth LE (https://tindeq.com/progressor_api/; UUIDs and opcodes as in Tindeq's
 * sample client), plus a simulated gauge for working on the screen without hardware.
 */
import { BleClient } from '@capacitor-community/bluetooth-le';
import { isNative } from './native';

export type Sample = { kg: number; /** Seconds on the gauge's own clock. */ t: number };

export interface Gauge {
  name: string;
  simulated: boolean;
  /** Zero the gauge with nothing hanging from it. */
  tare(): Promise<void>;
  start(onSample: (s: Sample) => void): Promise<void>;
  stop(): Promise<void>;
  disconnect(): Promise<void>;
}

const SERVICE = '7e4e1701-1ea6-40c9-9dcc-13d34ffead57';
const DATA = '7e4e1702-1ea6-40c9-9dcc-13d34ffead57';
const CONTROL = '7e4e1703-1ea6-40c9-9dcc-13d34ffead57';
const CMD = { tare: 0x64, start: 0x65, stop: 0x66 } as const;
const TAG_WEIGHT = 1;

/** A weight packet: tag, length, then 8-byte samples (float32 kg, uint32 microseconds), little endian. */
export function parseWeight(v: DataView): Sample[] {
  if (v.byteLength < 2 || v.getUint8(0) !== TAG_WEIGHT) return [];
  const end = Math.min(v.byteLength, 2 + v.getUint8(1));
  const out: Sample[] = [];
  for (let i = 2; i + 8 <= end; i += 8) {
    const kg = v.getFloat32(i, true);
    if (Number.isFinite(kg)) out.push({ kg, t: v.getUint32(i + 4, true) / 1e6 });
  }
  return out;
}

/** Opens the system's device list, filtered to Progressors, and connects to the one picked. */
export async function connectTindeq(onLost: () => void): Promise<Gauge> {
  if (!isNative()) throw new Error('Connecting a gauge needs the iPhone or Android app.');
  await BleClient.initialize({ androidNeverForLocation: true });
  const device = await BleClient.requestDevice({ namePrefix: 'Progressor', optionalServices: [SERVICE] });
  await BleClient.connect(device.deviceId, onLost);
  let listener: ((s: Sample) => void) | null = null;
  const send = (cmd: number) => BleClient.write(device.deviceId, SERVICE, CONTROL, new DataView(Uint8Array.of(cmd).buffer));
  try {
    await BleClient.startNotifications(device.deviceId, SERVICE, DATA, (v) => { for (const s of parseWeight(v)) listener?.(s); });
  } catch (e) {
    await BleClient.disconnect(device.deviceId).catch(() => undefined);
    throw e;
  }
  return {
    name: device.name ?? 'Progressor',
    simulated: false,
    tare: () => send(CMD.tare),
    async start(onSample) { listener = onSample; await send(CMD.start); },
    async stop() { listener = null; await send(CMD.stop); },
    async disconnect() { listener = null; await BleClient.disconnect(device.deviceId); },
  };
}

/** Development only: a pull that ramps up, holds for a few seconds and lets go. */
export function simulatedGauge(): Gauge {
  let timer: number | undefined;
  const clear = () => { window.clearInterval(timer); timer = undefined; };
  return {
    name: 'Simulated gauge',
    simulated: true,
    tare: async () => undefined,
    async start(onSample) {
      clear();
      const peak = 34 + Math.random() * 6;
      let t = 0;
      timer = window.setInterval(() => {
        t += 0.05;
        const shape = t < 0.8 ? 0 : t < 1.8 ? t - 0.8 : t < 5.5 ? 1 - (t - 1.8) * 0.025 : Math.max(0, 0.9 - (t - 5.5) * 3);
        onSample({ kg: Math.max(0, peak * shape + (shape > 0 ? Math.random() - 0.5 : 0)), t });
      }, 50);
    },
    stop: async () => clear(),
    disconnect: async () => clear(),
  };
}

/** Highest average force held over a window (default three seconds), or null when the pull was shorter. */
export function bestAverage(samples: Sample[], seconds = 3): number | null {
  let best: number | null = null, sum = 0, from = 0;
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i].kg;
    while (samples[i].t - samples[from + 1]?.t >= seconds) sum -= samples[from++].kg;
    if (samples[i].t - samples[from].t >= seconds) best = Math.max(best ?? 0, sum / (i - from + 1));
  }
  return best;
}

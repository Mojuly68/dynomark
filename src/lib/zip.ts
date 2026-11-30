// A small ZIP reader and writer for backups. Nothing is compressed (photos and videos already are), so entries stay
// as slices of the original files and a long video never has to fit in memory.

const TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();

async function crc32(b: Blob): Promise<number> {
  let c = 0xffffffff;
  for (let at = 0; at < b.size; at += 1 << 20) {
    const u = new Uint8Array(await b.slice(at, at + (1 << 20)).arrayBuffer());
    for (let i = 0; i < u.length; i++) c = TABLE[(c ^ u[i]) & 255] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

const MAX = 0xfffffffe;

export async function makeZip(entries: { name: string; blob: Blob }[]): Promise<Blob> {
  const parts: BlobPart[] = [], dir: BlobPart[] = [];
  let at = 0, dirSize = 0;
  const enc = new TextEncoder();
  for (const e of entries) {
    const name = enc.encode(e.name), crc = await crc32(e.blob), size = e.blob.size, offset = at;
    if (size > MAX || at > MAX) throw new Error('too-big');
    const head = (central: boolean) => {
      const b = new DataView(new ArrayBuffer(central ? 46 : 30));
      let o = 0;
      const u32 = (v: number) => { b.setUint32(o, v, true); o += 4; }, u16 = (v: number) => { b.setUint16(o, v, true); o += 2; };
      u32(central ? 0x02014b50 : 0x04034b50);
      if (central) u16(20);
      u16(20); u16(0x0800); u16(0); u16(0); u16(0x21);
      u32(crc); u32(size); u32(size); u16(name.length); u16(0);
      if (central) { u16(0); u16(0); u16(0); u32(0); u32(offset); }
      return b.buffer;
    };
    parts.push(head(false), name, e.blob);
    dir.push(head(true), name);
    dirSize += 46 + name.length;
    at += 30 + name.length + size;
  }
  if (at + dirSize > MAX) throw new Error('too-big');
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, dirSize, true);
  end.setUint32(16, at, true);
  return new Blob([...parts, ...dir, end.buffer], { type: 'application/zip' });
}

/** Entries of a ZIP made by makeZip, or re-zipped on a computer. */
export async function readZip(file: Blob): Promise<Map<string, Blob>> {
  const tail = file.size - Math.min(file.size, 65557);
  const t = new DataView(await file.slice(tail).arrayBuffer());
  let e = -1;
  for (let i = t.byteLength - 22; i >= 0; i--) if (t.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('not-zip');
  const n = t.getUint16(e + 10, true), size = t.getUint32(e + 12, true), start = t.getUint32(e + 16, true);
  const d = new DataView(await file.slice(start, start + size).arrayBuffer());
  const out = new Map<string, Blob>();
  const dec = new TextDecoder();
  let p = 0;
  for (let i = 0; i < n; i++) {
    if (p + 46 > d.byteLength || d.getUint32(p, true) !== 0x02014b50) throw new Error('not-zip');
    const method = d.getUint16(p + 10, true), packed = d.getUint32(p + 20, true), plain = d.getUint32(p + 24, true);
    const nl = d.getUint16(p + 28, true), xl = d.getUint16(p + 30, true), cl = d.getUint16(p + 32, true), off = d.getUint32(p + 42, true);
    const name = dec.decode(new Uint8Array(d.buffer, p + 46, nl));
    p += 46 + nl + xl + cl;
    if (name.endsWith('/')) continue;
    const h = new DataView(await file.slice(off, off + 30).arrayBuffer());
    if (h.byteLength < 30 || h.getUint32(0, true) !== 0x04034b50) throw new Error('not-zip');
    const at = off + 30 + h.getUint16(26, true) + h.getUint16(28, true);
    const raw = file.slice(at, at + packed);
    if (method === 8) { out.set(name, await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob()); continue; }
    if (method !== 0 || packed !== plain) throw new Error('not-zip');
    out.set(name, raw);
  }
  return out;
}

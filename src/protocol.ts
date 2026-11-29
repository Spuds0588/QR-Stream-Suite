/** Wire format: `QRS1:<session>:<index>:<total>:<base64>` — index 0 is JSON metadata. */
export const PREFIX = 'QRS1:';
export const CHUNK = 700;

export type Meta = { n: string; t: string; z: boolean; s: number };
export type Parsed = { sid: string; i: number; n: number; p: string };

export const b64 = (u: Uint8Array) => {
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
};

export const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

const stream = (u: Uint8Array, t: 'CompressionStream' | 'DecompressionStream', f: CompressionFormat) =>
  new Response(new Blob([u as unknown as BlobPart]).stream().pipeThrough(new (globalThis[t] as any)(f))).arrayBuffer().then((b) => new Uint8Array(b));

export const deflate = (u: Uint8Array) => stream(u, 'CompressionStream', 'deflate');
export const inflate = (u: Uint8Array) => stream(u, 'DecompressionStream', 'deflate');

export function parse(text: string): Parsed | null {
  if (!text.startsWith(PREFIX)) return null;
  const [, sid, i, n, ...rest] = text.split(':');
  const index = Number(i);
  const total = Number(n);
  if (!sid || !Number.isInteger(index) || !Number.isInteger(total) || total < 1) return null;
  return { sid, i: index, n: total, p: rest.join(':') };
}

/** Build frames from raw bytes. Compression is only kept when it actually shrinks the payload. */
export async function encode(data: Uint8Array, name: string, type: string): Promise<string[]> {
  const packed = await deflate(data);
  const z = packed.length < data.length;
  const payload = b64(z ? packed : data);
  const n = Math.max(1, Math.ceil(payload.length / CHUNK));
  const sid = Math.random().toString(36).slice(2, 6).toUpperCase();
  const meta: Meta = { n: name, t: type || 'application/octet-stream', z, s: data.length };
  const head = `${PREFIX}${sid}:0:${n}:${b64(new TextEncoder().encode(JSON.stringify(meta)))}`;
  const frames = [head];
  for (let i = 0; i < n; i++) frames.push(`${PREFIX}${sid}:${i + 1}:${n}:${payload.slice(i * CHUNK, (i + 1) * CHUNK)}`);
  return frames;
}

/** Order-tolerant, duplicate-tolerant frame collector. */
export class Collector {
  sid = '';
  n = 0;
  meta: Meta | null = null;
  frames = new Map<number, string>();

  /** Feed a scanned string. Returns true when the transfer is complete. */
  add(text: string) {
    const f = parse(text);
    if (!f) return false;
    if (f.sid !== this.sid) (this.sid = f.sid), (this.n = f.n), this.frames.clear(), (this.meta = null);
    if (this.frames.has(f.i)) return this.done;
    this.frames.set(f.i, f.p);
    if (f.i === 0) this.meta = JSON.parse(new TextDecoder().decode(unb64(f.p)));
    return this.done;
  }

  get got() { return Math.max(0, this.frames.size - 1); }
  get done() { return !!this.meta && this.frames.size === this.n + 1; }

  async result() {
    const joined = Array.from({ length: this.n }, (_, i) => this.frames.get(i + 1) ?? '').join('');
    let bytes = unb64(joined);
    if (this.meta!.z) bytes = await inflate(bytes);
    const meta = this.meta!;
    return { blob: new Blob([bytes as unknown as BlobPart], { type: meta.t }), name: meta.n, size: meta.s, isText: meta.t.startsWith('text/') || /\.(txt|md|json|csv|html|xml|svg)$/i.test(meta.n) };
  }

  reset() { this.sid = ''; this.n = 0; this.frames.clear(); this.meta = null; }
}

export const fmtBytes = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);

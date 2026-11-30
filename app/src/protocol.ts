/** Wire format: `QRS1:<session>:<index>:<total>:<base64>` — index 0 is JSON metadata. */
export const PREFIX = 'QRS1:';
/** Base64 chars per frame. Measured against a weak camera (heavy blur and noise, downscaled to
 *  the reader's 720 px canvas): 900 leaves ~3 camera pixels per module, where 1300 fails. Target
 *  hardware is old and cheap, so the reliability margin wins over the extra kilobytes. */
export const CHUNK = 900;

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

type Session = { n: number; frames: Map<number, string>; meta: Meta | null };
const full = (s: Session) => !!s.meta && s.frames.size === s.n + 1;

/** Order-tolerant, duplicate-tolerant frame collector.
 *  It keeps a few streams at once instead of letting a stray frame from another sender
 *  (or a restart of the same one) wipe what has already been caught: the loop refills the
 *  gaps, so joining mid-loop, out of order, or losing the metadata frame for a while is fine. */
export class Collector {
  private all = new Map<string, Session>();

  /** The stream with the most frames caught so far. */
  private get cur(): Session | null {
    let best: Session | null = null;
    for (const s of this.all.values()) if (!best || s.frames.size >= best.frames.size) best = s;
    return best;
  }

  get n() { return this.cur?.n ?? 0; }
  get meta() { return this.cur?.meta ?? null; }

  /** Feed a scanned string. Returns true when some stream is complete. */
  add(text: string) {
    const f = parse(text);
    if (!f) return false;
    let s = this.all.get(f.sid);
    if (!s) {
      if (this.all.size > 3) this.all.delete(this.all.keys().next().value!);
      s = { n: f.n, frames: new Map(), meta: null };
      this.all.set(f.sid, s);
    }
    s.n = f.n;
    if (s.frames.has(f.i)) return this.done;
    s.frames.set(f.i, f.p);
    if (f.i === 0) s.meta = JSON.parse(new TextDecoder().decode(unb64(f.p)));
    return this.done;
  }

  get got() { return Math.max(0, (this.cur?.frames.size ?? 1) - 1); }
  get done() { return [...this.all.values()].some(full); }

  /** The newest completed stream wins: a restarted sender should not be answered with the old file. */
  async result() {
    const s = [...this.all.values()].filter(full).pop() ?? this.cur!;
    const joined = Array.from({ length: s.n }, (_, i) => s.frames.get(i + 1) ?? '').join('');
    let bytes = unb64(joined);
    if (s.meta!.z) bytes = await inflate(bytes);
    const meta = s.meta!;
    return { blob: new Blob([bytes as unknown as BlobPart], { type: meta.t }), name: meta.n, size: meta.s, isText: meta.t.startsWith('text/') || /\.(txt|md|json|csv|html|xml|svg)$/i.test(meta.n) };
  }

  reset() { this.all.clear(); }
}

export const fmtBytes = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);

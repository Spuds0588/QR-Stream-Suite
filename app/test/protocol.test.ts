import { describe, expect, it } from 'vitest';
import { create } from 'qrcode';
import jsQR from 'jsqr';
import { CHUNK, Collector, encode, parse } from '../src/protocol';

const rand = (n: number) => new Uint8Array(n).map(() => Math.random() * 256);

describe('wire format', () => {
  it('parses a frame and rejects junk', () => {
    expect(parse('QRS1:AB12:3:9:aGk=')).toEqual({ sid: 'AB12', i: 3, n: 9, p: 'aGk=' });
    expect(parse('https://example.com')).toBeNull();
    expect(parse('QRS1:AB12:x:9:aGk=')).toBeNull();
  });

  it('survives a colon inside the payload', () => {
    expect(parse('QRS1:AB12:1:2:aa:bb')?.p).toBe('aa:bb');
  });
});

describe('send -> receive', () => {
  it('round-trips arbitrary bytes in reverse order with duplicates', async () => {
    const data = rand(5000);
    const frames = await encode(data, 'blob.bin', 'application/octet-stream');
    const c = new Collector();
    for (const f of [...frames].reverse()) {
      c.add(f);
      c.add(f);
    }
    expect(c.done).toBe(true);
    const r = await c.result();
    expect(r.name).toBe('blob.bin');
    expect(new Uint8Array(await r.blob.arrayBuffer())).toEqual(data);
  });

  it('keeps text small by deflating it', async () => {
    const data = new TextEncoder().encode('the quick brown fox '.repeat(500));
    const frames = await encode(data, 'fox.txt', 'text/plain');
    const c = new Collector();
    frames.forEach((f) => c.add(f));
    expect(c.meta?.z).toBe(true);
    expect(frames.length).toBeLessThan(data.length / CHUNK + 1);
    expect(new Uint8Array(await (await c.result()).blob.arrayBuffer())).toEqual(data);
  });

  it('reports progress and ignores a second stream', async () => {
    const a = await encode(new TextEncoder().encode('aaa'), 'a.txt', 'text/plain');
    const b = await encode(new TextEncoder().encode('bbb'), 'b.txt', 'text/plain');
    const c = new Collector();
    a.slice(0, 2).forEach((f) => c.add(f));
    expect(c.got).toBe(1);
    b.forEach((f) => c.add(f));
    expect(c.meta?.n).toBe('b.txt');
    expect(new TextDecoder().decode(new Uint8Array(await (await c.result()).blob.arrayBuffer()))).toBe('bbb');
  });

  it('handles an empty file', async () => {
    const frames = await encode(new Uint8Array(0), 'empty.txt', 'text/plain');
    const c = new Collector();
    frames.forEach((f) => c.add(f));
    expect(c.done).toBe(true);
    expect((await c.result()).size).toBe(0);
  });

  it('completes when it joins in the middle of the loop', async () => {
    const data = rand(5000);
    const frames = await encode(data, 'mid.bin', 'application/octet-stream');
    const c = new Collector();
    const half = Math.floor(frames.length / 2);
    [...frames.slice(half), ...frames.slice(0, half)].forEach((f) => c.add(f));
    expect(c.done).toBe(true);
    expect(new Uint8Array(await (await c.result()).blob.arrayBuffer())).toEqual(data);
  });

  it('keeps progress when another stream cuts in', async () => {
    const data = rand(3000);
    const a = await encode(data, 'a.bin', 'application/octet-stream');
    const b = await encode(new TextEncoder().encode('x'), 'b.txt', 'text/plain');
    const c = new Collector();
    a.slice(0, 3).forEach((f) => c.add(f));
    expect(c.got).toBe(2);
    c.add(b[0]);
    expect(c.got).toBe(2);
    a.forEach((f) => c.add(f));
    expect(c.done).toBe(true);
    expect((await c.result()).name).toBe('a.bin');
    expect(new Uint8Array(await (await c.result()).blob.arrayBuffer())).toEqual(data);
  });
});

describe('QR path', () => {
  /** Render modules the same way drawQR does, then decode with jsQR — the real camera path. */
  const render = (text: string) => {
    const { modules } = create(text, { errorCorrectionLevel: 'L' });
    const scale = 4;
    const quiet = 4;
    const size = (modules.size + quiet * 2) * scale;
    const px = new Uint8ClampedArray(size * size * 4).fill(255);
    for (let y = 0; y < modules.size; y++)
      for (let x = 0; x < modules.size; x++) {
        if (!modules.data[y * modules.size + x]) continue;
        for (let dy = 0; dy < scale; dy++)
          for (let dx = 0; dx < scale; dx++) {
            const i = (((y + quiet) * scale + dy) * size + (x + quiet) * scale + dx) * 4;
            px[i] = px[i + 1] = px[i + 2] = 0;
          }
      }
    return { px, size };
  };

  it('encodes a full-size frame that jsQR can read back', async () => {
    const data = rand(2000);
    const frames = await encode(data, 'x.bin', 'application/octet-stream');
    const frame = frames[Math.min(2, frames.length - 1)];
    const { px, size } = render(frame);
    expect(jsQR(px, size, size)?.data).toBe(frame);
  }, 20_000);
});

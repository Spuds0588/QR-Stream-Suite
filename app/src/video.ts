import { drawQR } from './qr';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Render the frame loop into a .webm with native canvas + MediaRecorder. Returns null when unsupported. */
export async function exportWebm(frames: string[], fps: number, onFrame?: (i: number) => void): Promise<Blob | null> {
  if (!('MediaRecorder' in window) || !('captureStream' in HTMLCanvasElement.prototype)) return null;
  const size = 720;
  const out = document.createElement('canvas');
  out.width = out.height = size;
  const ctx = out.getContext('2d')!;
  const tmp = document.createElement('canvas');
  const stream = out.captureStream(fps);
  const types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const mimeType = types.find((t) => MediaRecorder.isTypeSupported(t));
  if (!mimeType) return null;
  const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: Math.min(8_000_000, 1_200_000 * fps) });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<void>((r) => (rec.onstop = () => r()));
  rec.start();
  ctx.fillStyle = '#fff';
  for (let i = 0; i < frames.length; i++) {
    drawQR(tmp, frames[i]);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, size, size);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tmp, 0, 0, size, size);
    onFrame?.(i);
    await sleep(1000 / fps);
  }
  rec.stop();
  stream.getTracks().forEach((t) => t.stop());
  await done;
  console.log('[Video] exported', frames.length, 'frames');
  return new Blob(chunks, { type: 'video/webm' });
}

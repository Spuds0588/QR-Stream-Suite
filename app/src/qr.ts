import { create } from 'qrcode';

/** Draw a QR 1 pixel per module; CSS scales it up crisply (image-rendering: pixelated). */
export function drawQR(canvas: HTMLCanvasElement, text: string) {
  const { modules } = create(text, { errorCorrectionLevel: 'L' });
  const quiet = 4;
  const total = modules.size + quiet * 2;
  if (canvas.width !== total) (canvas.width = total), (canvas.height = total);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, total, total);
  ctx.fillStyle = '#000';
  const d = modules.data;
  for (let y = 0; y < modules.size; y++)
    for (let x = 0; x < modules.size; x++) if (d[y * modules.size + x]) ctx.fillRect(x + quiet, y + quiet, 1, 1);
}

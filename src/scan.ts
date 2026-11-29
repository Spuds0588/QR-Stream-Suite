import jsQR from 'jsqr';

type Det = { detect: (s: CanvasImageSource) => Promise<{ rawValue: string }[]> };

/** Camera reader: native BarcodeDetector when available, jsQR everywhere else (iOS Safari). */
export class Reader {
  private stream?: MediaStream;
  private timer = 0;
  private det?: Det;
  private canvas = document.createElement('canvas');
  private stopped = false;

  constructor(private video: HTMLVideoElement, private onCode: (v: string) => void, private onError: (m: string) => void) {}

  async start() {
    if (!navigator.mediaDevices?.getUserMedia) return this.onError('no-camera-api');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false });
    } catch (e) {
      console.log('[Reader] camera', e);
      return this.onError(String((e as Error).name || e));
    }
    this.video.srcObject = this.stream;
    await this.video.play().catch(() => {});
    const BD = (window as any).BarcodeDetector;
    if (BD) try { this.det = new BD({ formats: ['qr_code'] }); } catch { this.det = undefined; }
    console.log('[Reader] started', this.det ? 'BarcodeDetector' : 'jsQR');
    this.timer = window.setInterval(() => this.tick(), 160);
  }

  private async tick() {
    if (this.stopped || this.video.readyState < 2) return;
    try {
      if (this.det) {
        for (const b of await this.det.detect(this.video)) this.onCode(b.rawValue);
        return;
      }
      const w = this.canvas.width = Math.min(720, this.video.videoWidth || 720);
      const h = this.canvas.height = Math.round((this.video.videoHeight || 720) * (w / (this.video.videoWidth || w)));
      const ctx = this.canvas.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(this.video, 0, 0, w, h);
      const res = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
      if (res?.data) this.onCode(res.data);
    } catch (e) {
      console.log('[Reader] decode', e);
    }
  }

  stop() {
    this.stopped = true;
    clearInterval(this.timer);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.video.srcObject = null;
  }
}

import './style.css';
import { Collector, encode, fmtBytes } from './protocol';
import { drawQR } from './qr';
import { Reader } from './scan';
import { exportWebm } from './video';
import { microReader } from './micro';
import { applyI18n, detectLang, LANGS, loadLang, t } from './i18n';
import { loadPeer, peerFromHash, peerLink } from './peer';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const $$ = (s: string) => Array.from(document.querySelectorAll<HTMLElement>(s));

const views = { home: $('#home'), send: $('#send'), receive: $('#receive'), reader: $('#reader') } as Record<string, HTMLElement>;
const qr = $<HTMLCanvasElement>('#qr');
const bar = $('#bar');

let reader: Reader | null = null;
let frames: string[] = [];
let idx = 0;
let timer = 0;
let paused = false;
let busy = false;
let chosen: Blob | null = null;
let chosenName = '';
let col = new Collector();
let phase = 0;
let host: any = null;

/** The one fixed QR that puts a device with no app straight into Receive mode. */
const readerHref = () => new URL('?mode=receive', location.href).href;

function show(view: keyof typeof views) {
  Object.entries(views).forEach(([k, el]) => (el.hidden = k !== view));
  if (view !== 'receive') (reader?.stop(), (reader = null));
  if (view !== 'send') (clearInterval(timer), (timer = 0));
  if (view === 'reader') (drawQR($<HTMLCanvasElement>('#readerQr'), readerHref()), ($('#readerUrl').textContent = readerHref()), ($('#readerInfo').textContent = ''));
  else closePeer();
  scrollTo(0, 0);
}

/** Every view change goes through here so entering Receive always starts the camera. */
const go = (v: keyof typeof views) => (show(v), v === 'receive' && startReceive());

function save(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

const fps = () => Number($<HTMLSelectElement>('#fps').value) || 2;

function cycle() {
  clearInterval(timer);
  timer = window.setInterval(() => !paused && frames.length && drawQR(qr, frames[++idx % frames.length]), 1000 / fps());
}

/** Step 1 is the fixed reader QR; step 2 is the animated file stream. */
function showPhase() {
  const btn = $<HTMLButtonElement>('#phaseBtn');
  $('#phase').textContent = t(phase ? 'step2' : 'step1');
  btn.textContent = t(phase ? 'readerQr' : 'showStream');
  clearInterval(timer);
  if (phase) (drawQR(qr, frames[0]), (idx = 0), cycle());
  else drawQR(qr, readerHref());
}

async function startSend() {
  const file = chosen;
  if (!file) return;
  $<HTMLButtonElement>('#start').disabled = true;
  $('#setupInfo').textContent = t('preparing');
  try {
    const data = new Uint8Array(await file.arrayBuffer());
    const name = chosenName || 'file';
    frames = await encode(data, name, file.type || 'application/octet-stream');
    idx = 0;
    $('#setup').hidden = true;
    $('#player').hidden = false;
    $('#picked').textContent = '';
    $('#setupInfo').textContent = '';
    $('#sendInfo').textContent = `${name} · ${fmtBytes(data.length)} · ${t('frames').replace('{n}', String(frames.length))}`;
    phase = 0;
    showPhase();
    console.log('[QR Stream] stream ready', frames.length, 'frames');
  } catch (e) {
    console.log('[QR Stream] encode failed', e);
    $('#setupInfo').textContent = `${t('error')}: ${(e as Error).message}`;
    $<HTMLButtonElement>('#start').disabled = false;
  }
}

async function saveVideo() {
  if (busy) return;
  busy = true;
  const info = $('#sendInfo');
  const before = info.textContent;
  info.textContent = t('rendering');
  try {
    const blob = await exportWebm(frames, 2, (i) => (info.textContent = `${Math.round((i / frames.length) * 100)}%`));
    if (!blob) throw new Error('MediaRecorder unsupported');
    save(blob, `${(chosenName || 'stream').replace(/\.[^.]+$/, '')}.webm`);
    info.textContent = before;
  } catch (e) {
    console.log('[QR Stream] video export failed', e);
    info.textContent = `${t('error')}: ${(e as Error).message}`;
  }
  busy = false;
}

async function startReceive() {
  col = new Collector();
  $('#result').hidden = true;
  $<HTMLAnchorElement>('#save').hidden = true;
  $('#resultText').hidden = true;
  $('#scanStatus').textContent = t('scanHint');
  bar.style.width = '0%';
  reader = new Reader(
    $<HTMLVideoElement>('#cam'),
    (v) => {
      if (col.add(v)) finish();
      else if (col.n) {
        bar.style.width = `${(col.got / col.n) * 100}%`;
        $('#scanStatus').textContent = `${col.got} / ${col.n}`;
      }
    },
    (why) => {
      console.log('[QR Stream] camera error', why);
      $('#scanStatus').textContent = t('camError');
    },
  );
  await reader.start();
}

async function finish() {
  reader?.stop();
  reader = null;
  const r = await col.result();
  bar.style.width = '100%';
  $('#scanStatus').textContent = `${t('complete')} · ${r.name} · ${fmtBytes(r.size)}`;
  const a = $<HTMLAnchorElement>('#save');
  a.href = URL.createObjectURL(r.blob);
  a.download = r.name;
  a.hidden = false;
  const pre = $<HTMLPreElement>('#resultText');
  pre.hidden = true;
  if (r.isText && r.size < 200_000) (pre.textContent = await r.blob.text()), (pre.hidden = false);
  $('#result').hidden = false;
  console.log('[QR Stream] received', r.name, r.size);
}

function resetSend() {
  (frames = []), (idx = 0), (chosen = null), (chosenName = ''), (paused = false), (phase = 0);
  clearInterval(timer);
  $('#player').hidden = true;
  $('#setup').hidden = false;
  $<HTMLInputElement>('#file').value = '';
  $('#picked').textContent = '';
  $('#sendInfo').textContent = '';
  $('#setupInfo').textContent = '';
  $<HTMLButtonElement>('#start').disabled = false;
  $('#pause').textContent = t('pause');
}

const readerFile = () => new File([microReader()], 'qr-stream-reader.html', { type: 'text/html' });

function saveReader() {
  save(readerFile(), 'qr-stream-reader.html');
  $('#readerInfo').textContent = `${t('saved')}: qr-stream-reader.html`;
}

/** Pass the same tiny file over the device's own sharing (AirDrop, Quick Share, Bluetooth, chat). */
async function shareReader() {
  const file = readerFile();
  try {
    if (navigator.share && navigator.canShare?.({ files: [file] })) return void (await navigator.share({ files: [file], title: 'QR Stream reader' }));
  } catch (e) {
    if ((e as Error).name === 'AbortError') return;
    console.log('[QR Stream] share failed', e);
  }
  saveReader();
}

/** Close an open internet handoff and put the button back. */
function closePeer() {
  if (!host) return;
  host.destroy();
  host = null;
  $('#peerQr').hidden = true;
  $('#peerInfo').textContent = '';
  $('#peer-share').textContent = t('peerShare');
}

/** Internet backup: send the same tiny reader over a PeerJS data channel instead of a QR. */
async function sharePeer() {
  const info = $('#peerInfo');
  if (host) return closePeer();
  info.textContent = t('connecting');
  try {
    const Peer = await loadPeer();
    host = new Peer();
    host.on('open', (id: string) => {
      drawQR($<HTMLCanvasElement>('#peerQr'), peerLink(location.href, id));
      $('#peerQr').hidden = false;
      $('#peer-share').textContent = t('peerStop');
      info.textContent = `${t('peerWaiting')}\n${peerLink(location.href, id)}`;
      console.log('[QR Stream] peer open', id);
    });
    host.on('connection', (conn: any) =>
      conn.on('open', () => {
        conn.send({ name: 'qr-stream-reader.html', html: microReader() });
        info.textContent = t('peerSent');
        console.log('[QR Stream] reader sent to a peer');
        setTimeout(closePeer, 1200);
      }),
    );
    host.on('error', (e: any) => (console.log('[QR Stream] peer error', e?.type ?? e), (info.textContent = t('peerOffline')), closePeer()));
  } catch (e) {
    console.log('[QR Stream] peerjs unavailable', e);
    info.textContent = t('peerOffline');
    closePeer();
  }
}

/** Opened from a `#peer=<id>` link: take the reader off the data channel and save it. */
async function receivePeer(id: string) {
  show('reader');
  const info = $('#peerInfo');
  info.textContent = t('connecting');
  try {
    const Peer = await loadPeer();
    const p = new Peer();
    p.on('open', () => {
      const conn = p.connect(id);
      conn.on('data', (d: any) => {
        if (!d?.html) return;
        save(new Blob([d.html], { type: 'text/html' }), d.name || 'qr-stream-reader.html');
        info.textContent = t('peerReceived');
        console.log('[QR Stream] reader received from a peer');
        p.destroy();
      });
      conn.on('error', () => (info.textContent = t('peerOffline'), p.destroy()));
    });
    p.on('error', (e: any) => (console.log('[QR Stream] peer error', e?.type ?? e), (info.textContent = t('peerOffline')), p.destroy()));
  } catch (e) {
    console.log('[QR Stream] peerjs unavailable', e);
    info.textContent = t('peerOffline');
  }
}

/** Read a file handed over by the Android share sheet (service worker -> Cache API -> here). */
async function pickupShare() {
  if (!new URLSearchParams(location.search).has('shared')) return;
  try {
    const cache = await caches.open('qrs-share');
    const keys = await cache.keys();
    if (!keys.length) return;
    const res = await cache.match(keys[0]);
    await cache.delete(keys[0]);
    if (!res) return;
    chosen = await res.blob();
    chosenName = decodeURIComponent(keys[0].url.split('/').pop() || 'shared');
    $('#picked').textContent = `${t('sharedFile').replace('{n}', chosenName)} · ${fmtBytes(chosen.size)}`;
    show('send');
  } catch (e) {
    console.log('[QR Stream] share pickup failed', e);
  }
}

async function setLang(code: string) {
  await loadLang(code);
  applyI18n();
  localStorage.setItem('lang', code);
  document.documentElement.lang = code;
  document.documentElement.dir = ['ar', 'he', 'fa', 'ur'].includes(code) ? 'rtl' : 'ltr';
}

async function init() {
  const sel = $<HTMLSelectElement>('#lang');
  sel.innerHTML = LANGS.map(([c, n]) => `<option value="${c}">${n}</option>`).join('');
  const lang = localStorage.getItem('lang') || detectLang();
  sel.value = lang;
  await setLang(lang);
  sel.onchange = () => setLang(sel.value);

  $('#go-send').onclick = () => go('send');
  $('#go-receive').onclick = () => go('receive');
  $('#go-reader').onclick = () => go('reader');
  $('#share-reader').onclick = shareReader;
  $('#save-reader').onclick = saveReader;
  $('#peer-share').onclick = sharePeer;
  $('#phaseBtn').onclick = () => ((phase = 1 - phase), showPhase());
  $$('[data-back]').forEach((b) => (b.onclick = () => go('home')));
  $('#start').onclick = startSend;
  $('#pause').onclick = (e) => {
    paused = !paused;
    (e.currentTarget as HTMLButtonElement).textContent = t(paused ? 'resume' : 'pause');
  };
  $<HTMLSelectElement>('#fps').onchange = cycle;
  $('#video').onclick = saveVideo;
  $('#reset').onclick = resetSend;
  $('#again').onclick = startReceive;
  $<HTMLInputElement>('#file').onchange = (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    (chosen = f), (chosenName = f.name), ($('#picked').textContent = `${f.name} · ${fmtBytes(f.size)}`);
  };

  if ('serviceWorker' in navigator)
    navigator.serviceWorker
      .register(new URL('sw.js', location.href).href)
      .then(() => ($('#offline').hidden = false))
      .catch((e) => console.log('[QR Stream] sw failed', e));

  const mode = new URLSearchParams(location.search).get('mode');
  const peerId = peerFromHash(location.hash);
  if (mode === 'receive') go('receive');
  else if (mode === 'send') go('send');
  else if (peerId) receivePeer(peerId);
  else pickupShare();

  // The link may be opened in a tab that already runs the app: a hash change is not a reload.
  addEventListener('hashchange', () => peerFromHash(location.hash) && receivePeer(peerFromHash(location.hash)));
}

init();

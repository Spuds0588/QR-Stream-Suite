import './style.css';
import { Collector, encode, fmtBytes } from './protocol';
import { drawQR } from './qr';
import { Reader } from './scan';
import { exportWebm } from './video';
import { applyI18n, detectLang, LANGS, loadLang, t } from './i18n';
import { castLink, dropPeer, loadPeer, peerLink } from './peer';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const $$ = (s: string) => Array.from(document.querySelectorAll<HTMLElement>(s));

const views = { home: $('#home'), send: $('#send'), receive: $('#receive') } as Record<string, HTMLElement>;
const qr = $<HTMLCanvasElement>('#qr');
const bar = $('#bar');

let reader: Reader | null = null;
let frames: string[] = [];
let idx = 0;
let timer = 0;
let busy = false;
let chosen: Blob | null = null;
let chosenName = '';
let col = new Collector();
let host: any = null;
let cast: any = null;

function show(view: keyof typeof views) {
  Object.entries(views).forEach(([k, el]) => (el.hidden = k !== view));
  if (view !== 'receive') (reader?.stop(), (reader = null));
  if (view !== 'send') (clearInterval(timer), (timer = 0), closePeer(), castStop());
  scrollTo(0, 0);
}

/** Every view change goes through here so entering Receive always starts the camera. */
const go = (v: 'home' | 'send' | 'receive') => (show(v), v === 'receive' && startReceive());

function save(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

/** No knob: the stream runs at the fastest rate a phone camera still reads cleanly.
 *  15 fps keeps each frame on screen for four display refreshes, so a 30 fps camera gets
 *  two full exposures of it. Faster streams tear under rolling shutter and decode worse. */
const RATE = 15;

function cycle() {
  clearInterval(timer);
  timer = window.setInterval(() => frames.length && drawQR(qr, frames[++idx % frames.length]), 1000 / RATE);
  stats();
}

/** Show what this speed buys: frames per second times the bytes each frame carries. */
function stats() {
  if (!frames.length || !chosen) return;
  const rate = Math.max(1, Math.round(((chosen.size / frames.length) * RATE) / 1024));
  $('#sendInfo').textContent = `${chosenName || 'file'} · ${fmtBytes(chosen.size)} · ${t('frames').replace('{n}', String(frames.length))} · ~${rate} KB/s`;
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
    drawQR(qr, frames[0]);
    cycle();
    console.log('[QR Stream] stream ready', frames.length, 'frames');
  } catch (e) {
    console.log('[QR Stream] encode failed', e);
    $('#setupInfo').textContent = `${t('error')}: ${(e as Error).message}`;
    $<HTMLButtonElement>('#start').disabled = false;
  }
}

/** Render the stream to a video and hand it to the device's own share sheet, downloading it if there is none. */
async function shareVideo() {
  if (busy) return;
  busy = true;
  const info = $('#sendInfo');
  const before = info.textContent;
  info.textContent = t('rendering');
  try {
    const blob = await exportWebm(frames, RATE, (i) => (info.textContent = `${Math.round((i / frames.length) * 100)}%`));
    if (!blob) throw new Error('MediaRecorder unsupported');
    info.textContent = before;
    const name = `${(chosenName || 'stream').replace(/\.[^.]+$/, '')}.webm`;
    const file = new File([blob], name, { type: 'video/webm' });
    if (navigator.canShare?.({ files: [file] })) return void (await navigator.share({ files: [file], title: name }));
    save(blob, name);
  } catch (e) {
    if ((e as Error).name === 'AbortError') return;
    console.log('[QR Stream] video share failed', e);
    info.textContent = `${t('error')}: ${(e as Error).message}`;
  } finally {
    busy = false;
  }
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
  (frames = []), (idx = 0), (chosen = null), (chosenName = '');
  clearInterval(timer);
  $('#player').hidden = true;
  $('#setup').hidden = false;
  $<HTMLInputElement>('#file').value = '';
  $('#picked').textContent = '';
  $('#sendInfo').textContent = '';
  $('#setupInfo').textContent = '';
  $<HTMLButtonElement>('#start').disabled = false;
}

/** Drop the peer: closes the channel and unregisters the id so the broker keeps nothing. */
function closePeer() {
  if (!host) return;
  dropPeer(host);
  host = null;
  $('#peerQr').hidden = true;
  $('#peer-send').textContent = t('peerSend');
}

/** Internet path: hand the chosen file straight to another device. One shot, warned, closed after. */
async function sendPeer() {
  const info = $('#peerInfo');
  if (host) return closePeer();
  if (!chosen) return void (info.textContent = t('chooseFile'));
  info.textContent = t('connecting');
  try {
    const Peer = await loadPeer();
    host = new Peer();
    host.on('open', (id: string) => {
      drawQR($<HTMLCanvasElement>('#peerQr'), peerLink(location.href, id));
      $('#peerQr').hidden = false;
      $('#peer-send').textContent = t('peerStop');
      info.textContent = `${t('peerWaiting')}\n${peerLink(location.href, id)}`;
      console.log('[QR Stream] peer open', id);
    });
    host.on('connection', (conn: any) => {
      conn.on('open', async () => {
        const file = chosen!;
        info.textContent = t('peerSending');
        conn.send({ name: chosenName || 'file', type: file.type || 'application/octet-stream', size: file.size });
        conn.send(await file.arrayBuffer());
        console.log('[QR Stream] peer sending', file.size, 'bytes');
        setTimeout(() => host && closePeer(), 30_000);
      });
      conn.on('data', (d: any) => {
        if (d !== 'ok') return;
        console.log('[QR Stream] peer acknowledged, closing');
        closePeer();
        $('#peerInfo').textContent = t('peerDone');
      });
    });
    host.on('error', (e: any) => (console.log('[QR Stream] peer error', e?.type ?? e), (info.textContent = t('peerFail')), closePeer()));
  } catch (e) {
    console.log('[QR Stream] peerjs unavailable', e);
    info.textContent = t('peerFail');
    closePeer();
  }
}

/** Four unambiguous characters: the code someone types on the big screen. */
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => CODE_CHARS[b % 32]).join('');

/** Each frame as a PNG data URL at ~1000 px, so the cast page needs no QR library of its own.
 *  Data URLs are plain strings, the one payload PeerJS always delivers whatever the browser. */
function castImages(): string[] {
  const small = document.createElement('canvas');
  const big = document.createElement('canvas');
  const ctx = big.getContext('2d')!;
  const out: string[] = [];
  for (const f of frames) {
    drawQR(small, f);
    const s = Math.max(2, Math.round(1000 / small.width));
    big.width = big.height = small.width * s;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, big.width, big.height);
    ctx.drawImage(small, 0, 0, big.width, big.height);
    out.push(big.toDataURL('image/png'));
  }
  return out;
}

/** Cast screen: hand the frames to a big screen on the same network. Either side can end it, and
 *  ending it destroys the peer, so the link and the code die with the session. */
async function castBegin() {
  const info = $('#castInfo');
  if (cast) return castStop();
  if (!frames.length) return void (info.textContent = t('chooseFile'));
  const code = newCode();
  info.textContent = t('connecting');
  try {
    const Peer = await loadPeer();
    cast = new Peer(`qrs-${code}`);
    cast.on('open', () => {
      drawQR($<HTMLCanvasElement>('#castQr'), castLink(location.href, `qrs-${code}`));
      ($('#castQr').hidden = false), ($('#castPanel').hidden = false);
      $('#cast').textContent = t('castStop');
      info.textContent = t('castWaiting').replace('{c}', code);
      console.log('[QR Stream] cast open', code);
    });
    cast.on('connection', (conn: any) =>
      conn.on('open', async () => {
        info.textContent = t('preparing');
        const imgs = castImages();
        conn.send({ name: chosenName || 'file', count: imgs.length });
        for (const f of imgs) conn.send(f);
        (window as any).__phoneConn = conn;
        conn.on('data', (d: any) => ((window as any).__phoneGot = typeof d + ':' + String(d).slice(0, 40)));
        info.textContent = t('castSending');
        console.log('[QR Stream] cast sent', imgs.length, 'frames', imgs[0]?.length, 'chars each');
        // Either side can end it: if the screen does, the phone should not keep pretending.
        conn.on('close', () => cast && ((info.textContent = t('castEnded')), castStop()));
      }),
    );
    cast.on('error', (e: any) => (console.log('[QR Stream] cast error', e?.type ?? e), (info.textContent = t('castFail')), castStop()));
  } catch (e) {
    console.log('[QR Stream] cast unavailable', e);
    info.textContent = t('castFail');
    castStop();
  }
}

function castStop() {
  if (!cast) return;
  dropPeer(cast);
  cast = null;
  $('#castPanel').hidden = true;
  $('#cast').textContent = t('cast');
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
    history.replaceState(null, '', './');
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
  $$('[data-back]').forEach((b) => (b.onclick = () => go('home')));
  $('#start').onclick = startSend;
  $('#video').onclick = shareVideo;
  $('#reset').onclick = resetSend;
  $('#again').onclick = startReceive;
  $('#peer-send').onclick = sendPeer;
  $('#cast').onclick = castBegin;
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
  if (mode === 'receive') go('receive');
  else if (mode === 'send') go('send');
  else pickupShare();
}

init();

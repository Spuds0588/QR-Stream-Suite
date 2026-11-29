import './style.css';
import { Collector, encode, fmtBytes } from './protocol';
import { drawQR } from './qr';
import { Reader } from './scan';
import { exportWebm } from './video';
import { microReader } from './micro';
import { applyI18n, detectLang, LANGS, loadLang, t } from './i18n';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const $$ = (s: string) => Array.from(document.querySelectorAll<HTMLElement>(s));

const views = { home: $('#home'), send: $('#send'), receive: $('#receive') } as Record<string, HTMLElement>;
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

function show(view: keyof typeof views) {
  Object.entries(views).forEach(([k, el]) => (el.hidden = k !== view));
  if (view !== 'receive') (reader?.stop(), (reader = null));
  if (view !== 'send') (clearInterval(timer), (timer = 0));
  scrollTo(0, 0);
}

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

async function startSend() {
  const text = $<HTMLTextAreaElement>('#text').value.trim();
  if (!chosen && !text) return;
  $<HTMLButtonElement>('#start').disabled = true;
  $('#setupInfo').textContent = t('preparing');
  try {
    const data = chosen ? new Uint8Array(await chosen.arrayBuffer()) : new TextEncoder().encode(text);
    const name = chosen ? chosenName : 'message.txt';
    frames = await encode(data, name, chosen?.type || 'text/plain');
    idx = 0;
    $('#setup').hidden = true;
    $('#player').hidden = false;
    $('#picked').textContent = '';
    $('#setupInfo').textContent = '';
    $('#sendInfo').textContent = `${name} · ${fmtBytes(data.length)} · ${t('frames').replace('{n}', String(frames.length))}`;
    drawQR(qr, frames[0]);
    cycle();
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
    save(blob, `${(chosen ? chosenName : 'stream').replace(/\.[^.]+$/, '')}.webm`);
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
  (frames = []), (idx = 0), (chosen = null), (chosenName = ''), (paused = false);
  clearInterval(timer);
  $('#player').hidden = true;
  $('#setup').hidden = false;
  $<HTMLTextAreaElement>('#text').value = '';
  $<HTMLInputElement>('#file').value = '';
  $('#picked').textContent = '';
  $('#sendInfo').textContent = '';
  $('#setupInfo').textContent = '';
  $<HTMLButtonElement>('#start').disabled = false;
  $('#pause').textContent = t('pause');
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

  $('#go-send').onclick = () => show('send');
  $('#go-receive').onclick = () => show('receive');
  $$('[data-back]').forEach((b) => (b.onclick = () => show('home')));
  $('#start').onclick = startSend;
  $('#pause').onclick = (e) => {
    paused = !paused;
    (e.currentTarget as HTMLButtonElement).textContent = t(paused ? 'resume' : 'pause');
  };
  $<HTMLSelectElement>('#fps').onchange = cycle;
  $('#video').onclick = saveVideo;
  $('#micro').onclick = () => save(new Blob([microReader()], { type: 'text/html' }), 'qr-stream-reader.html');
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
  if (mode === 'receive') (show('receive'), startReceive());
  else if (mode === 'send') show('send');
  else pickupShare();
}

init();

/* English ships inline so the app works before any pack is fetched. */
const en: Record<string, string> = {
  h1: 'Transfer files with a screen and a camera',
  lede: 'Animated QR codes carry a file or a message from one device to another. No internet, no Bluetooth, no cables, no upload.',
  send: 'Send',
  sendHint: 'Show a QR stream',
  receive: 'Receive',
  receiveHint: 'Scan with the camera',
  offlineReady: 'Ready to work offline',
  chooseFile: 'Choose a file',
  or: 'or paste text',
  messagePlaceholder: 'Message or small text…',
  start: 'Start stream',
  pause: 'Pause',
  resume: 'Resume',
  saveVideo: 'Save video',
  saveReader: 'Save reader',
  rendering: 'Rendering video… this takes one loop',
  scanHint: 'Point the camera at the QR stream',
  camError: 'Camera unavailable. Use HTTPS and allow camera access.',
  download: 'Download',
  again: 'Scan another',
  language: 'Language',
  credit: 'Based on QR Stream by hermitm0nk',
  frames: '{n} frames',
  preparing: 'Preparing…',
  complete: 'Complete',
  newStream: 'New stream',
  error: 'Something went wrong',
  sharedFile: 'Shared file: {n}',
};

/** [code, native name]. Packs live in public/i18n/<code>.json and load on demand. */
export const LANGS: [string, string][] = [
  ['en', 'English'],
  ['es', 'Español'],
  ['pt', 'Português'],
  ['fr', 'Français'],
  ['de', 'Deutsch'],
  ['it', 'Italiano'],
  ['nl', 'Nederlands'],
  ['pl', 'Polski'],
  ['ru', 'Русский'],
  ['uk', 'Українська'],
  ['tr', 'Türkçe'],
  ['ar', 'العربية'],
  ['he', 'עברית'],
  ['fa', 'فارسی'],
  ['ur', 'اردو'],
  ['hi', 'हिन्दी'],
  ['bn', 'বাংলা'],
  ['id', 'Bahasa Indonesia'],
  ['ms', 'Bahasa Melayu'],
  ['vi', 'Tiếng Việt'],
  ['th', 'ไทย'],
  ['zh-Hans', '简体中文'],
  ['zh-Hant', '繁體中文'],
  ['ja', '日本語'],
  ['ko', '한국어'],
];

let dict = en;
export const t = (k: string) => dict[k] ?? en[k] ?? k;

export async function loadLang(code: string) {
  if (code === 'en') return void (dict = en);
  try {
    const res = await fetch(new URL(`i18n/${code}.json`, location.href).href);
    if (!res.ok) throw new Error(String(res.status));
    dict = { ...en, ...(await res.json()) };
  } catch (e) {
    console.log('[QR Stream] language pack failed', code, e);
    dict = en;
  }
}

export function applyI18n() {
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => (el.textContent = t(el.dataset.i18n!)));
  document.querySelectorAll<HTMLElement>('[data-i18n-ph]').forEach((el) => el.setAttribute('placeholder', t(el.dataset.i18nPh!)));
  document.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nAria!)));
}

export function detectLang() {
  for (const raw of navigator.languages || [navigator.language]) {
    const l = raw.toLowerCase();
    const hit = LANGS.find(([c]) => c.toLowerCase() === l) || (l.startsWith('zh')
      ? [l.includes('tw') || l.includes('hk') || l.includes('hant') ? 'zh-Hant' : 'zh-Hans']
      : LANGS.find(([c]) => c === l.split('-')[0]));
    if (hit) return hit[0];
  }
  return 'en';
}

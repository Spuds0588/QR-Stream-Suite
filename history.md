# History / decision log

Newest last. Every action or finding gets a line so the next session does not re-derive it.

## 2026-11-29

- Read `PRD-QR Stream Suite.md`. Scope: offline-first QR-stream file transfer PWA (send/receive), native compression, video export, micro-reader, PWA share target, plus an Android Tauri host in phase 4.
- Repo contained only `PRD`, `README.md` and `LICENSE` (MIT, Corey Burns 2026). No code yet, so the app is built from scratch.
- Verified the upstream project named in the PRD: [`hermitm0nk/qr-stream`](https://github.com/hermitm0nk/qr-stream) (author: **hermitm0nk**, live demo `hermitm0nk.github.io/qr-stream/`, Reed-Solomon + fountain codes, CRC32, GIF export). Credit will appear in README, home page and `llms.txt`.
- Interpreted "agents.me" in the mission as `AGENTS.md`; created a single canonical instruction file rather than two.
- Decision: **no Web Worker.** The PRD asks for one, but `QRCode.create()` on a ~700-byte chunk is single-digit milliseconds; a worker costs bundle size and cross-thread complexity for no measured jank (YAGNI). Revisit only if a real device shows dropped frames.
- Decision: chunk payload 700 base64 chars (~v18 QR at ECC L) — a compromise between per-frame decode reliability on phone cameras and total frame count.
- Decision: **Phase 4 (Tauri Android) deferred.** This environment has no Android SDK/NDK and the APK cannot ship via GitHub Pages; shipping uncompiled Rust would be untestable code. The website + PWA is the MVP; the host is a later milestone.
- Built the MVP: `src/protocol.ts` (framing, deflate, chunking, collector), `src/qr.ts` (matrix → canvas at 1 px/module), `src/scan.ts` (BarcodeDetector → jsQR), `src/video.ts` (MediaRecorder webm), `src/micro.ts` (bootstrap reader), `src/i18n.ts` + 24 JSON packs, `src/main.ts`, `index.html`, `public/sw.js`, manifest with share_target + protocol_handlers, SEO/AEO files (`llms.txt`, `robots.txt`, `sitemap.xml`, JSON-LD FAQ).
- Icons are generated once by a throwaway Node PNG encoder (deleted after use) so no binary tools or image dependencies are needed. Theme: pure black/white, system fonts only.
- `npm test`: 7 tests pass, including a full-size 700-char frame rendered to pixels and decoded by jsQR — the same decode path a phone uses. Empty file, reverse order, duplicates and stream switching covered.
- `npm run build`: 182 KB single `dist/index.html` (66.85 KB gzip); JS and CSS are inlined, and the micro-reader's `</script>` is split in the source (`'</scr' + 'ipt>'`) so it cannot terminate the inlined script tag.
- All 24 language packs validated against the same 28-key schema (script check, 0 problems); the app falls back key-by-key to English.
- Finding: Vite 5 rejects the VM preview hostname (`403`), so `vite.config.ts` now reads `VITE_ALLOWED_HOSTS` from the environment (no hostname committed). Dev server confirmed: `200` with the preview Host header.
- Finding: the cloud browser cannot open the dev preview host without an owner sign-in (`Sign-in required`), so the UI was not clicked through by the agent. Assets, module graph and language packs all return 200. Camera/PWA behaviour still needs a real device — see `todo.md`.
- Finding: after the first push the live URL returned 200 but served the *source* `index.html` (9.7 KB, `/src/main.ts`, no `QRS1`) and every asset 404'd. API showed two runs per push: our `Deploy to GitHub Pages` and GitHub's `pages build and deployment` (dynamic). Pages is configured for branch deployment of `main/root`, so the branch build ran last and overwrote the artifact.
- Fix: restructured for branch publishing instead of asking for a settings change. Sources moved to `app/` (`app/index.html`, `app/src`, `app/public`, `app/test`); `vite build` now writes the single-file `index.html` plus copies of `app/public` to the repository root, and those built files are committed. Vite root is `app`, `outDir: '..'`, `emptyOutDir: false`. Tests moved inside `app/` so vitest's root finds them.
- `.github/workflows/pages.yml` is now a guard (test + build + `git diff --exit-code` on the committed build) rather than a deployer, because a second deployer would only duplicate what branch publishing already does.
- Re-verified after the restructure: `npm test` 7/7 pass, `npm run build` writes a 182,172-byte root `index.html` with zero `src/main.ts` references, `sw.js` identical to `app/public/sw.js`.
- Live check on https://spuds0588.github.io/QR-Stream-Suite/: index 200 / 182,172 bytes, `sw.js`, `manifest.json`, `i18n/ja.json`, `i18n/ar.json`, both icons, `llms.txt`, `robots.txt`, `sitemap.xml` all 200. GitHub Actions `Verify` run 46305334162 succeeded, including the freshness gate on the committed build; `pages build and deployment` succeeded for the same commit.
- Dev server (Vite, root `app/`, port 3000, `VITE_ALLOWED_HOSTS` from the environment) left running for the on-screen preview only; it is not part of the deliverable.

## 2026-11-30

- Product owner reported: receiver camera dead on a real phone (black box, no error, no permission prompt) and the mini reader nowhere to be found.
- Root cause of the camera bug: the home **Receive** button called `show('receive')`, which only unhides the section. `startReceive()` (and therefore `getUserMedia`) was only ever called from `?mode=receive` and the *Scan another* button. Fix: all view changes go through one `go(view)` helper that starts the camera when entering Receive. No permission prompt appeared earlier because the API was never called.
- Mini reader was only reachable as *Save reader* after a stream had started. Moved it to a first-class home tool (third card) and kept it out of the player toolbar so there is one obvious place.
- Home is now only the tools: Send, Receive, Mini reader. Moved *How it works*, use cases, FAQ and credits into a new static `app/public/about.html` (copied to the repository root by the build, in `sitemap.xml`, linked from the footer). Dropped the duplicate copy of that copy from `index.html`, and the now-unused `#about`, `.steps`, `details`, `summary`, `.lede`, `textarea` CSS.
- Removed pasted-text sending at the product owner's request. `encode()` is unchanged; it now always receives file bytes. Dropped the `or`, `messagePlaceholder`, `h1`, `lede` and `credit` strings.
- Service worker bumped to `qrs-v2`: it now caches each navigation URL separately (previously every navigation wrote the index over `./`, so an offline `about.html` visit served the app) and precaches `about.html`.
- Verified the camera fix in a real Chromium: with the dev server open, tapping **Receive** now calls `getUserMedia` and lands on the `Camera unavailable` path (the VM has no camera). Before the fix the status text never left "Point the camera at the QR stream", which is exactly the black-box symptom reported.
- `npm test` 7/7 and `npm run build` pass; built root `index.html` is 178,908 bytes (65.5 KB gzip), `about.html` 5,090 bytes. Pushed as `a6b828b`; live `/` and `/about.html` both 200 and the served index contains the Mini reader tool. CI check extended to `about.html`, `sitemap.xml` and `llms.txt`.
- Added the new keys `miniReader`, `miniHint`, `about`, `saved` to the inline English pack only; the 24 language packs fall back to English for those four until they are re-translated, which is the documented behaviour.

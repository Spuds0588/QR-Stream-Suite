# TODO — QR Stream Suite MVP

## In progress
- [ ] MVP web PWA: send + receive over animated QR streams, deployed to GitHub Pages.

## Phases (from `PRD-QR Stream Suite.md`)
- [x] Phase 0 — Repo docs: `AGENTS.md`, `todo.md`, `history.md`, credit to upstream.
- [x] Phase 1 — Foundation: Vite + TS, single-file build, manifest (`share_target`, `protocol_handlers`), service worker offline cache + `/share-target` Cache API hijack, `?shared=1` pickup, `?mode=receive` routing.
- [x] Phase 2 — Engine: native deflate/inflate, chunking, QR matrix rendering, universal reader (`BarcodeDetector` → `jsQR`), out-of-order/duplicate-resilient frame map, reassembly + download.
- [x] Phase 3 — Civil tools: `.webm` video exporter, mini-reader bootstrap export. (Pasted-text sending was built then removed on 2026-11-30 at the product owner's request: the tool is for files.)
- [ ] Phase 4 — Android "Bubble" (Tauri + Rust `TcpListener` on :8080). **Deferred** — needs Android NDK/SDK + Rust cross-compile, which this environment cannot build or test, and an APK cannot be hosted on GitHub Pages. Tracked for a later pass.
- [x] Phase 5 — SEO/AEO: JSON-LD on the app, full copy/FAQ on `about.html`, `llms.txt`, `robots.txt`, `sitemap.xml`.
- [x] 2026-11-30 — Fix camera not starting from the Receive button (`go()` helper), promote the mini reader to a home tool, move all explanation to `about.html`, drop text sending, precache `about.html` in `qrs-v2`.
- [x] 2026-11-30 — Reader handoff: one fixed reader QR (`./?mode=receive`) shown as step 1 of every send, then the file stream as step 2; home **Reader** view with `Share reader` (Web Share files) and `Save file`. Service worker `qrs-v3`.
- [x] 2026-11-30 — PeerJS internet backup: **Reader → Share over the internet** sends the tiny reader over a data channel (lib lazy-loaded as `peer-lib.js`); `#peer=<id>` receives it. Service worker `qrs-v4`.
- [ ] Known limit, documented on `about.html`: a reader saved to disk has no camera (secure-context rule), so the hosted app is the only no-install camera path on phones.
- [x] Phase 6 — Modular i18n packs (`public/i18n/*.json`), browser-language detection, RTL support. 24 packs + inline English.
- [x] Publish on GitHub Pages from `main / root` with the built files committed; CI verifies the build matches the source.
- [ ] Product owner: open https://spuds0588.github.io/QR-Stream-Suite/ and confirm the UI renders, the language picker loads a pack, and Send shows a moving QR code.

## Backlog / nice-to-have (not MVP)
- GIF export (upstream has it; video export covers the use case).
- Fountain/Reed-Solomon redundancy for very lossy scans.
- CLI sender.

## Verified from here

- `npm test` (7 tests: framing, compression, reverse order, duplicates, stream switch, empty file, real jsQR decode of a full frame).
- `npm run build` → single 182 KB `index.html` (66.9 KB gzip).
- GitHub Actions `Verify` run green, including the committed-build freshness gate.
- Live Pages URL and every static asset return 200.

## Needs the product owner on a real device
- Camera scan of a live QR stream (desktop→phone), both `BarcodeDetector` and `jsQR` paths.
- iOS Safari install, camera permission prompt, download of received file.
- Android "Share to QR Stream" (share target) end to end.
- Web Share? (not implemented — API is not needed).
- Confirm `.webm` playback in the target browsers.
- Tap **Receive** on the phone: the permission prompt should appear and the preview should show the back camera.
- Send a small file from desktop and scan it with the phone: progress should climb and the download should appear.
- Open **Reader** on a second phone and scan its QR with a third device's camera: the app should open on the stream view with the camera running.
- Tap **Share over the internet** on one phone, then open the `#peer=…` link it shows on another device: the reader file should arrive.
- Tap **Share reader** on Android: the share sheet should offer the tiny HTML file; send it to a phone with no network, open it from the chat/download folder, and receive the stream with it.
- Confirm the page installs as an app and still opens with the network off.

# TODO — QR Stream Suite MVP

## In progress
- [ ] MVP web PWA: send + receive over animated QR streams, deployed to GitHub Pages.

## Phases (from `PRD-QR Stream Suite.md`)
- [x] Phase 0 — Repo docs: `AGENTS.md`, `todo.md`, `history.md`, credit to upstream.
- [x] Phase 1 — Foundation: Vite + TS, single-file build, manifest (`share_target`, `protocol_handlers`), service worker offline cache + `/share-target` Cache API hijack, `?shared=1` pickup, `?mode=receive` routing.
- [x] Phase 2 — Engine: native deflate/inflate, chunking, QR matrix rendering, universal reader (`BarcodeDetector` → `jsQR`), out-of-order/duplicate-resilient frame map, reassembly + download.
- [x] Phase 3 — Civil tools: `.webm` video exporter, micro-reader bootstrap export, text messages.
- [ ] Phase 4 — Android "Bubble" (Tauri + Rust `TcpListener` on :8080). **Deferred** — needs Android NDK/SDK + Rust cross-compile, which this environment cannot build or test, and an APK cannot be hosted on GitHub Pages. Tracked for a later pass.
- [x] Phase 5 — SEO/AEO landing content, `llms.txt`, `robots.txt`, `sitemap.xml`, JSON-LD.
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
- Send a small text from desktop and scan it with a phone: progress should climb and the download/copy result should appear.
- Save the micro-reader and open it on a second device against the same stream.
- Confirm the page installs as an app and still opens with the network off.

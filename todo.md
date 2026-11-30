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
- [x] 2026-11-30 — Removed the mini reader and the reader-handoff QR (a file-opened reader has no camera anyway). Added `no-referrer` and documented what headers cannot hide.
- [x] 2026-11-30 — Pause removed; collector holds several sessions so a stray frame or a restarted sender cannot wipe progress (`cur`/`full`/newest-full `result()`), 2 new tests; **Save video** became **Share video** (native `navigator.share` with a `File`, download fallback).
- [x] 2026-11-30 — Speed: receiver decodes continuously (`requestAnimationFrame` loop, 480 px jsQR canvas) instead of a 160 ms timer; the sender runs at a fixed `RATE = 15` fps with no settings, reports `~7 KB/s`, and exports video at the same rate.
- [x] 2026-11-30 — Frame density measured instead of guessed: `CHUNK` 700 → 1100 chars (~0.8 KB, ~12 KB/s) and the jsQR canvas 480 → 720 px, because a simulated camera pipeline showed jsQR needs ~3 camera px per module and the old canvas gave 2.2. Verified by 57% more payload per frame in the model; the real decode rate still needs a phone.
- [x] 2026-11-30 — Density re-set for weak hardware: `CHUNK` 900 (675 B/frame, ~10 KB/s, 3.0 camera px per module in the weak-camera model) rather than the 1100 that only a good lens handled comfortably.
- [x] 2026-11-30 — Cast: `cast.html` (4 KB, no dependencies) plus a Cast panel in the player row. Phone renders the frames to PNG and sends them over PeerJS; the screen loops them at 15 fps; either side ends the session and the peer is destroyed.
- [x] 2026-11-30 — Cast verified in two browser tabs through the broker: frames render at ~15 fps on the screen, `End session` and `Stop casting` both kill the session on both ends, and a used code answers "That code is not live".
- [ ] Cast on real hardware: open `cast.html` on a TV box/laptop browser (its remote is the hard part of typing four characters) and confirm a phone on the same network reaches it over WebRTC with the broker only for signalling.
- [ ] Cast from a file big enough to matter: a few hundred frames mean a few hundred PNG data URLs in one burst, and the TV's memory may not enjoy it. If it struggles, chunk the send or send the frames as the stream runs.
- [ ] Still to confirm on hardware: that a phone sustains 15 decodes/s of a 101-module frame at 720 px. If the counter stalls, drop the canvas back to 600.
- [x] 2026-11-30 — Peer links now open a standalone 2.4 KB receiver (`peer.html`) instead of the app, and an Android share lands in Send with the file already picked (URL restored after pickup). Service worker `qrs-v6`.
- [x] 2026-11-30 — PeerJS returned as an opt-in **file** send in Send: one-shot link + QR, man-in-the-middle warning under the button, receiver acks, peer destroyed and broker id unregistered when the transfer ends (30 s watchdog, and leaving the view closes it too).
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
- Tap **Share reader** on Android: the share sheet should offer the tiny HTML file; send it to a phone with no network, open it from the chat/download folder, and receive the stream with it.
- Tap **Send over the internet** on one phone, open the link on another, and confirm the file arrives and both ends close the peer ("Sent. Connection closed and the link is dead.").
- Android: share a photo or document from another app to QR Stream and confirm it opens in Send with the file already picked, ready for stream or link.
- Tap **Share video** on Android and confirm the share sheet offers the `.webm`.
- Send a few-hundred-KB file phone-to-phone and time it: at 15 fps and ~0.5 KB/frame the counter should climb steadily. If it stalls, frames are being missed and the frame density (`CHUNK`) is the knob to change.
- Confirm the page installs as an app and still opens with the network off.

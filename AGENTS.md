# AI Agent / Developer Instructions

Welcome to the QR Stream Suite repository. You are acting as an expert software developer working on this codebase. Read these rules before writing any code.

## Non-negotiables

1. **YAGNI (You Aren't Gonna Need It).** Do not build what nobody asked for. No frameworks, databases, state managers, or abstractions for a future that may not arrive. If a native browser API exists, use it instead of a dependency.
2. **One-line solutions first.** Prefer the shortest expression that is still readable. A helper that is used once and fits on a line belongs inline. Clever is fine when it is obvious; verbose boilerplate is not.
3. **Low memory dev environment.** This machine has ~4 GB RAM. Clean up after every task: stop dev/build servers you started, delete `dist/`, `node_modules/.vite`, temp scripts, downloaded test fixtures and screenshots you no longer need. Never leave a watcher or a headless browser running. Run one heavy command at a time. Leaving junk around slows the environment to a crawl and can collapse it.
4. **Offline first.** Assume zero internet at runtime. No CDNs, no remote fonts, no cloud APIs, no telemetry. Everything is bundled, generated locally, or cached by the service worker.
5. **Widest compatibility.** Default system fonts only (`system-ui, -apple-system, Segoe UI, Roboto, sans-serif` + `monospace`). No web fonts, no modern-syntax-only features that break older iOS Safari without a guard. Dark, black-and-white, minimalist theme. Keep the total codebase small: every kilobyte is transmitted to a user who may be on a hostile network.
6. **i18n stays modular.** English ships inline (the app must work with the first byte). Every other language is a small JSON pack in `app/public/i18n/` fetched on demand and cached by the service worker, so an installed app only ever stores the language it uses. Prefer icons/symbols over words where meaning is obvious.
7. **This project is based on [`hermitm0nk/qr-stream`](https://github.com/hermitm0nk/qr-stream)** by **hermitm0nk**. Keep that credit in `README.md`, the home page footer, and `public/llms.txt`. Do not remove it.

## Architectural directives

- **No IndexedDB boilerplate.** To pass a shared file from the service worker to the window use the Cache API: wrap the `File` in a `Response` and `cache.put()` it. Never add `idb`.
- **Compression.** Native `CompressionStream` / `DecompressionStream` only. No `pako`, `fflate`, `jszip`.
- **QR reading.** `BarcodeDetector` when present, `jsQR` as the universal fallback (iOS Safari). No reader file is generated any more; the app is Send and Receive.
- **Video export.** `canvas.captureStream()` + `MediaRecorder`, `.webm`. Never `ffmpeg.wasm`.
- **QR generation.** `qrcode` core matrix builder, drawn to canvas by hand. Do not generate data URLs per frame.
- **QR is the default path; the peer path is the one deliberate exception.** No analytics, no CDN, no font or asset host; after load the app requests nothing but its own same-origin files. The explicit **Send over the internet** button may load PeerJS and contact its public broker for a single transfer, and only then: it stays opt-in, carries a visible man-in-the-middle warning, disconnects as soon as the file lands, and destroys the peer so the broker keeps no record of it.
- **Headers cannot hide the destination.** Keep `no-referrer` and zero third-party requests, but never claim the page conceals where it was loaded from; that needs a VPN, Tor or an already-installed copy.
- **Worker use is justified, not decorative.** Only spawn one when a measurement shows UI jank; QR matrix creation is a few milliseconds, so it runs on the main thread.
- **Protocol** is `QRS1:<session>:<index>:<total>:<base64 payload>`, frame `0` carries JSON metadata (`n` name, `t` type, `z` deflate flag, `s` bytes). Any change must update `app/src/protocol.ts` and `app/test/protocol.test.ts` together.

## Working process

1. **Build** the change.
2. **Test** it (`npm test`, plus `npm run build` when the bundle is touched).
3. **Commit and push** (`git commit`, `cloud_git` push) once the tests pass.
4. **Verify** the deployed GitHub Pages site or the dev server responds and the feature is reachable.
5. Write down what you learned in `history.md` and keep `todo.md` current, **after every action**, so no knowledge is lost between sessions.

## Testing honesty

Camera, installed-PWA, share-sheet and Android behaviour cannot be verified from CI or a headless shell. When that is the case, say so plainly and ask the product owner to test on a real device and report back. Never report an untested path as passing.

## Console logging

Prefix logs with the module: `[QR Stream]`, `[Reader]`, `[SW]`, `[Protocol]`. Mobile DevTools are hard to reach, so make the logs count.

## Hosting

GitHub Pages, project site path `/QR-Stream-Suite/`. Pages publishes **main / root**, so the build is committed: `npm run build` writes `index.html` and copies `app/public` (manifest, `sw.js`, `i18n/`, icons, SEO files) to the repository root. Never hand-edit those generated root files; edit `app/` and rebuild. Vite `base: './'` keeps every URL relative so the same build works at a subpath or a custom domain.

## Layout

```
app/index.html     app shell + SEO/AEO copy
app/src/*.ts       protocol, qr, scan, video, i18n, main
app/public/        manifest, service worker, i18n packs, icons, robots/llms/sitemap
app/test/          vitest suites
index.html         BUILT (committed for Pages)
```

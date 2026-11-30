# QR Stream Suite

An offline-first, censorship-resistant file transfer tool. A file is compressed in the browser, split into numbered chunks and displayed as an animated QR code stream. A second device scans the stream with its camera and rebuilds the file. No network path exists between the two devices: no internet, no Bluetooth, no cables, no upload.

**Live app:** https://spuds0588.github.io/QR-Stream-Suite/

<!-- credit-required -->
## Credit

QR Stream Suite is based on the open-source **[QR Stream](https://github.com/hermitm0nk/qr-stream)** project by **[hermitm0nk](https://github.com/hermitm0nk)**. Their browser-to-camera animated QR transfer, its chunking approach and its camera scanning model are the foundation this app builds on. Thank you.

The micro-reader idea and the "show a QR stream on a dumb screen" workflow also follow their design notes.

The optional internet handoff uses [PeerJS](https://peerjs.com/) (MIT), by the PeerJS contributors.

## Features

- **Send** a file as a looping QR stream.
- **Receive** with the camera, in any scan order, tolerating dropped and duplicate frames.
- **Reader handoff**: every send opens with one fixed QR that loads the app in Receive mode on the other device; the same tiny HTML reader can be shared or saved for a device with no network at all.
- **Internet backup (optional)**: **Reader → Share over the internet** hands that same reader file to a device over a PeerJS data channel, for when a QR cannot be scanned or the repository is blocked but the app is reachable somewhere.
- **Native compression** with `CompressionStream` (deflate) — only kept when it actually shrinks the payload.
- **Video export**: render the stream to a `.webm` with `canvas.captureStream` + `MediaRecorder`, playable on TVs and billboards.
- **Tools only**: the home screen is Send, Receive and Reader; all explanation lives on [about.html](https://spuds0588.github.io/QR-Stream-Suite/about.html).
- **PWA**: installable, works offline after the first load, Android share-target support.
- **25 languages** loaded as on-demand packs, right-to-left aware.
- **Offline-first, no tracking**: no analytics, no CDN, no web fonts, no server calls.

## Usage

1. Open the site on the sending device, choose **Send**, pick a file, press **Start stream**. The player opens on step 1, the fixed reader QR.
2. Let the other device scan that reader QR: the app opens in **Receive** and starts the camera. Nothing installed and no network? Use **Reader → Share reader / Save file** to pass the tiny HTML scanner over AirDrop, Quick Share or Bluetooth.
3. Press **Show file stream** and point the receiving camera at the animated stream. The receiver shows progress and offers the file once every frame has been seen.

Keep the QR code inside the camera frame. Scan order does not matter; the app keeps whatever it catches and loops forever.

## Internet backup (PeerJS)

`Reader → Share over the internet` loads PeerJS (a separate 87 KB file, fetched and cached only when the button is pressed) and opens a peer-to-peer data channel, then sends the same reader file over it. The link and QR it shows contain only a temporary peer id; nothing about the file you are transferring ever goes near it.

This exists for two situations: pointing a camera across a distance is awkward, and the repository may be blocked or taken down in some networks. Any reachable copy of the app — a mirror, a fork, an installed PWA — can join, so a handoff keeps working when the original URL does not. It cannot bootstrap a device that has never loaded the app at all; use the QR for that.

PeerJS's public broker is the only server this app ever contacts, and only when that button is pressed. PeerJS is MIT licensed.

## How it works

| Step | Detail |
| --- | --- |
| Compress | `CompressionStream('deflate')`, skipped when the result is not smaller |
| Chunk | 700-character base64 chunks |
| Frame | `QRS1:<session>:<index>:<total>:<base64>`; index `0` is JSON metadata |
| Encode | `qrcode` matrix → canvas, 1 px per module (crisp via `image-rendering: pixelated`) |
| Scan | `BarcodeDetector` when available, `jsQR` fallback for iOS Safari |
| Rebuild | `Map<index, chunk>` → join → base64 decode → `DecompressionStream` |

Practical file sizes are kilobytes to a few hundred kilobytes: the link is light, not radio.

## Development

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # protocol + real jsQR decode round-trip
npm run build    # writes the published files to the repository root
```

`peer-lib.js` is copied from `node_modules/peerjs` by `npm run build` and committed; do not edit it. Sources live in `app/`. `npm run build` produces a self-contained `index.html` (JS and CSS inlined) at the repository root and copies `app/public/` (including the static `about.html`) (manifest, service worker, icons, SEO files, language packs) next to it. Those root files are committed because GitHub Pages serves this repository from `main / root`; never hand-edit them, edit `app/` and rebuild.

## Deployment

GitHub Pages publishes this repository from **main / root**. The build output is committed, so a push is a deploy.

`.github/workflows/pages.yml` is a guard, not a deployer: on every push it installs, runs the tests, rebuilds, and fails if the committed root build differs from the source. Assets use relative paths (`base: './'`) so the same build works at a project subpath or a custom domain.

## Repository docs

- `AGENTS.md` — rules for AI agents and developers working here.
- `todo.md` — current work and gaps.
- `history.md` — decisions and findings log.
- `PRD-QR Stream Suite.md` — the product requirements this MVP implements.

## Not in this MVP

The Tauri Android wrapper and its Rust local HTTP server ("the Bubble"). It needs an Android SDK/NDK build and cannot be hosted on GitHub Pages; tracked in `todo.md`.
- Fountain/Reed-Solomon redundancy and GIF export, which upstream QR Stream already provides.

## License

MIT. Upstream QR Stream is also MIT; see its [repository](https://github.com/hermitm0nk/qr-stream) for its license and copyright.

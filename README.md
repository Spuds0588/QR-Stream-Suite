# QR Stream Suite

An offline-first, censorship-resistant file transfer tool. A file is compressed in the browser, split into numbered chunks and displayed as an animated QR code stream. A second device scans the stream with its camera and rebuilds the file. No network path exists between the two devices: no internet, no Bluetooth, no cables, no upload.

**Live app:** https://spuds0588.github.io/QR-Stream-Suite/

<!-- credit-required -->
## Credit

QR Stream Suite is based on the open-source **[QR Stream](https://github.com/hermitm0nk/qr-stream)** project by **[hermitm0nk](https://github.com/hermitm0nk)**. Their browser-to-camera animated QR transfer, its chunking approach and its camera scanning model are the foundation this app builds on. Thank you.

The micro-reader idea and the "show a QR stream on a dumb screen" workflow also follow their design notes.


## Features

- **Send** a file as a looping QR stream.
- **Receive** with the camera, in any scan order, tolerating dropped and duplicate frames.
- **Internet send (opt-in)**: **Send over the internet** hands the chosen file to another device over a PeerJS data channel, under a visible man-in-the-middle warning; the link opens a 2.4 KB receiver page rather than the app, and both ends disconnect once the file has landed.
- **Speed control**: 1 to 30 frames per second, with an estimated KB/s readout; the receiver decodes as fast as the device allows.
- **Native compression** with `CompressionStream` (deflate) — only kept when it actually shrinks the payload.
- **Video export**: render the stream to a `.webm` with `canvas.captureStream` + `MediaRecorder`, playable on TVs and billboards.
- **Two tools only**: the home screen is Send and Receive; all explanation lives on [about.html](https://spuds0588.github.io/QR-Stream-Suite/about.html).
- **Android share sheet**: share a file to QR Stream from any app and it opens in Send with the file already picked, so the only choice left is stream or link.
- **PWA**: installable, works offline after the first load.
- **25 languages** loaded as on-demand packs, right-to-left aware.
- **Offline-first by default**: no analytics, no CDN, no web fonts, no upload. The only server the app ever contacts is PeerJS's broker, and only when **Send over the internet** is pressed.

## Usage

1. Open the page on both devices once. After that first load both work with no network at all.
2. On the sender choose **Send**, pick a file, press **Start stream**.
3. On the receiver choose **Receive** and point the camera at the stream. The receiver shows progress and offers the file once every frame has been seen.

On Android, sharing a file to the installed app skips the picking step: it opens in Send with that file already chosen.

To skip the camera instead, press **Send over the internet**. The link it shows opens a small standalone receiver page (`peer.html`, about 2.4 KB) that connects, downloads the file, confirms back and disconnects — the receiving device never loads the full app.

Keep the QR code inside the camera frame. Scan order does not matter; the app keeps whatever it catches and loops forever.

## Speed

The ⏱ selector sets the stream to 1, 2, 4, 8, 15 or 30 frames per second, remembered per device. Throughput is frames per second times the bytes a frame carries — about 0.5 KB each — so 8 fps is roughly 4 KB/s and 30 fps roughly 15 KB/s, before compression.

The receiver does not sample on a fixed timer: it asks the camera for a decode as soon as the previous one finishes, so a faster stream is actually read instead of being skipped. What limits the real rate is the camera (a screen at 30 fps indoors tends to blur) and the decoder (`BarcodeDetector` is fast, `jsQR` on iOS costs tens of milliseconds per look). Start at 2, try 8 at short range with steady hands, and go to 15-30 when the phone is propped up or filming a monitor. If the counter stops climbing, drop the speed.

Saving the stream as video uses the same rate, with the bitrate raised to match so the codes stay readable.

## Sending over the internet (opt-in)

**Send over the internet** loads PeerJS (a separate 87 KB file, fetched and cached only when the button is pressed) and offers a link, with a QR of that link, to hand the chosen file to another device over a WebRTC data channel. The link points at `peer.html`: a standalone receiver of about 2.4 KB that connects, receives the file, triggers the download, acknowledges and disconnects. The receiving device never loads the full app.

It is **not private in the way the QR stream is**: the bytes travel over the internet and a man in the middle can watch them. That warning sits under the button in the app itself, not only here. The link is one-shot — the peer disconnects and is destroyed as soon as the receiver acknowledges the file, which also unregisters the id from the broker, so nothing is left behind to collect; a 30-second watchdog closes it even if the acknowledgement never comes. Leaving the Send view closes it too.

Use the QR stream for anything that matters. The peer path exists for distance, for a device that cannot scan, and as a fallback when a camera is unavailable.

## What the network can and cannot see

Unless **Send over the internet** is pressed, the app sends nothing after the page loads: no analytics, no fonts, no CDN, no upload, no third-party requests, and no service worker callbacks to anyone. The transferred file never touches a server; it travels as light from one screen to one camera. This is the actual protection: the network sees a page load, never a payload.

The page sends no referrer (`<meta name="referrer" content="no-referrer">`, plus `rel="noreferrer"` on outbound links), so following the credit or source link does not tell the next site where the visitor came from.

What no header can hide is the destination itself: the address, the DNS lookup and the TLS handshake are visible in the connection, and GitHub Pages controls the response headers, not this repository. If the destination has to be hidden, that is a job for a VPN, Tor, or a copy already installed on the device — not for anything the app can send.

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

Sources live in `app/`. `npm run build` produces a self-contained `index.html` (JS and CSS inlined) at the repository root and copies `app/public/` (including the static `about.html`) (manifest, service worker, icons, SEO files, language packs) next to it. Those root files are committed because GitHub Pages serves this repository from `main / root`; never hand-edit them, edit `app/` and rebuild.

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

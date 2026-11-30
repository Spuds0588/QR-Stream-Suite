# QR Stream Suite

An offline-first, censorship-resistant file transfer tool. A file is compressed in the browser, split into numbered chunks and displayed as an animated QR code stream. A second device scans the stream with its camera and rebuilds the file. No network path exists between the two devices: no internet, no Bluetooth, no cables, no upload.

**Live app:** https://spuds0588.github.io/QR-Stream-Suite/

<!-- credit-required -->
## Credit

QR Stream Suite is based on the open-source **[QR Stream](https://github.com/hermitm0nk/qr-stream)** project by **[hermitm0nk](https://github.com/hermitm0nk)**. Their browser-to-camera animated QR transfer, its chunking approach and its camera scanning model are the foundation this app builds on. Thank you.

The micro-reader idea and the "show a QR stream on a dumb screen" workflow also follow their design notes.


## Features

- **Send** a file as a looping QR stream.
- **Receive** with the camera in any scan order, tolerating dropped and duplicate frames. The collector holds several streams at once, so joining mid-loop, losing the metadata frame for a while, or catching a frame from a different sender never erases the progress already made.
- **Internet send (opt-in)**: **Send over the internet** hands the chosen file to another device over a PeerJS data channel, under a visible man-in-the-middle warning; the link opens a 2.4 KB receiver page rather than the app, and both ends disconnect once the file has landed.
- **As fast as it goes**: a fixed 15 fps stream (~10 KB/s) with no speed settings; the receiver decodes continuously and skips frames it cannot catch, because the loop repeats.
- **Native compression** with `CompressionStream` (deflate) — only kept when it actually shrinks the payload.
- **Video export and share**: render the stream to a `.webm` with `canvas.captureStream` + `MediaRecorder` and hand it to the device's share sheet (AirDrop, Quick Share, a chat app), falling back to a download where the browser cannot share files.
- **Cast to a big screen**: send the frames to any screen with a browser (`cast.html`) so a whole room scans one stream. No Cast SDK, no uploaded video, and either side can end the session for good.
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

The stream runs at a fixed 15 frames per second. There is no setting to get wrong, because there is no feedback channel to tune against: the transfer is one-way light, so the sender cannot see how fast the other phone is decoding.

15 fps is the fastest rate a phone camera reads reliably. Each frame stays on screen for four display refreshes, so a ~30 fps camera gets two full exposures of it; push faster and rolling shutter catches the change mid-read, tearing the code and decoding worse than it looks. Each frame carries about 0.7 KB of payload, so the stream moves roughly 10 KB/s.

Frame density is set by the weakest camera we expect to work, not by taste. A simulated camera pipeline (1280×720 capture, 1.5–2 px of optic blur, sensor noise, downscaled to the reader's canvas) showed two things. First, **pixels per module after the downscale** is what decides whether jsQR reads a frame: 700-character frames decoded about half the time on the old 480 px canvas (2.2 camera pixels per module) and in every run at 720 px (3.3). Second, density beyond that gets steadily worse for a weak lens — 900 characters holds 3.0 px per module, 1100 drops to 2.7, and 1300 started failing outright. Canvases wider than 720 px were less reliable, not more, and cost more CPU. So the app sits at 900 characters: about three pixels per module, the margin a cheap lens needs, and still 29% more data per frame than the original 700.

## Casting to a big screen

`cast.html` turns any screen with a browser — an Android TV box, a laptop on the venue's projector, a cheap tablet — into the reader for a whole room.

1. Open `cast.html` on the big screen once and bookmark it. It is a 4 KB page with no build step, cached by the service worker.
2. On the phone: **Send** → pick a file → **Start stream** → **Cast to a screen**.
3. Type the four characters the phone shows into the big screen, or scan the QR the app displays (it links to `cast.html#peer=<id>`).
4. The screen draws the stream full size and everyone points a camera at it.

The phone renders each frame once as a PNG (nearest-neighbour at ~1000 px so modules stay crisp) and sends the set over the same PeerJS broker the internet path uses; the frames themselves travel peer to peer and no file is uploaded. Once they land, the screen loops them locally at 15 fps with no further network traffic. **Either side ends the session** — `End session` on the screen, `Stop casting` on the phone — and that destroys the peer: the code, the link and the broker's record die with it. Nothing is left to expire on a timer you might forget.

The receiver is what decides how much of that it takes: it asks for a decode as soon as the previous one finishes, so a fast phone keeps up while a slow one skips frames. Nothing is lost by skipping — the stream loops, and the frames it missed come round again. Video export uses the same rate with the bitrate raised to match.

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
| Chunk | 900-character base64 chunks |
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

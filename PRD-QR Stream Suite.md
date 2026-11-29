# QR Stream Protocol & PWA Suite

## 1. Product Requirements Document (PRD)

### 1.1 Product Overview
The QR Stream Suite is an offline-first, censorship-resistant, cross-platform file transfer tool. It leverages high-speed QR code streaming, local network broadcasting, and native browser APIs to transfer files without an active internet connection. The product serves two distinct environments: "Hostile" (missionary fields, air-gapped transfers, avoiding detection) and "Civil" (conferences, museums, offline content distribution via digital displays).

### 1.2 Target Audience & Use Cases
*   **Hostile/Censorship-Resistant (The "Air-Gapped" Flow):** Users transferring sensitive texts/files offline without using detectable hotspots or Bluetooth pairing. Relies on optical data transfer (QR streams) and native browser compression.
*   **Civil/Public Distribution (The "Broadcast" Flow):** Event organizers looping data-rich QR streams on dumb TVs/billboards. Attendees scan the screen with their phone to download schedules, maps, or apps without using saturated venue Wi-Fi.
*   **The "Bubble" (The Viral Bootstrap Flow):** A seed user with the Android app creates a stealthy local HTTP server, allowing surrounding users to instantly download the standalone PWA directly from the host device.

### 1.3 Core Features
*   **Single-File PWA:** The entire web app compiles into a highly minified, offline-first application capable of being shared peer-to-peer.
*   **Tauri Android Host:** An Android APK wrapper containing a Rust-based local HTTP server (`0.0.0.0:8080`) to distribute the PWA over local Wi-Fi.
*   **Universal QR Stream Reader:** A robust camera reader handling dropped frames, out-of-order frames, and utilizing `jsQR` for broad iOS/Safari compatibility.
*   **Native Payload Compression:** Utilizes the browser's native `CompressionStream` (GZIP/Deflate) to shrink text payloads by up to 80% prior to QR encoding.
*   **Video Exporter:** Natively renders QR streams into downloadable `.webm` video files using the `MediaRecorder` API for playback on standard media players.
*   **Micro-Reader Bootstrap:** Generates a ~300-byte raw HTML file utilizing the native `BarcodeDetector` API. Can be shared via AirDrop/QuickShare to instantly equip a blank device with a QR stream reader.
*   **OS Integration:** Supports Web Share Target API on Android for direct "Share to App" functionality.

### 1.4 Technical Constraints & Principles
*   **YAGNI (You Aren't Gonna Need It):** No heavy zip libraries, no complex WebRTC signaling servers, no bloated database ORMs.
*   **Native First:** Prefer built-in browser APIs (`CompressionStream`, `MediaRecorder`, `BarcodeDetector`, `Web Crypto`) over third-party NPM packages.
*   **Apple Limitations:** Acknowledge and gracefully fallback for iOS limitations (no Web Share Target, flaky native BarcodeDetector).
*   **Zero-State UI:** The UI must be functional, minimal, and fast. No loading spinners while waiting for network requests because there is no network.

---

## 2. Implementation Guide

### 2.1 Tech Stack
*   **Frontend:** Vite, TypeScript, HTML/CSS (Vanilla or lightweight framework like Preact/Svelte to keep bundle size minimal).
*   **Backend (Android Wrapper):** Tauri v2 (Rust, Android NDK).
*   **QR Encoding:** `qrcode` (or lightweight equivalent) offloaded to a Web Worker.
*   **QR Decoding:** `jsQR` (for iOS fallback) & Native `BarcodeDetector` (for Android/Modern browsers).
*   **PWA:** Standard `manifest.json` and Service Worker (`sw.js`).

### 2.2 System Architecture & Modules

#### A. The PWA Controller (Main App Thread)
*   Coordinates state between Sender and Receiver modes.
*   **URL Parameter Routing:** Reads `?mode=receive` or custom scheme `web+qrstream://` to bypass the home screen and open the scanner directly.
*   **Web Worker Orchestration:** Spawns a background worker to handle the chunking, encoding, and QR generation of large files to prevent UI thread blocking.

#### B. The Service Worker (Cache Hijack)
*   Caches the entire app for offline use.
*   Intercepts `POST /share-target` from Android's native share sheet.
*   **Hack:** Stores the intercepted `File` object as a `Response` inside the `caches` API (bypassing the need for IndexedDB), redirects to `/?shared=1`, where the main thread retrieves and deletes it.

#### C. The Encoding & Compression Engine
*   Intercepts selected file -> Passes to `CompressionStream('deflate')`.
*   Converts compressed blob to Base64/Binary string.
*   Chunks string into formatted segments: e.g., `[Index]/[Total]:[Payload]`.
*   Generates QR codes and renders to Canvas.

#### D. The Universal Reader
*   Accesses back camera via `navigator.mediaDevices.getUserMedia`.
*   Captures frames to an offscreen canvas.
*   Scans canvas using `jsQR`.
*   Maintains a `Map<number, string>` of received chunks. Ignores duplicates.
*   Upon collecting `[Total]` frames, concatenates the string -> unwraps Base64 -> `DecompressionStream` -> triggers `<a download>` blob.

#### E. Tauri Rust Server (`src-tauri/src/lib.rs`)
*   Uses `local-ip-address` to determine device IP.
*   Binds a raw `TcpListener` to port 8080.
*   Serves the static single-file PWA `index.html` as a raw HTTP 200 response to any connected client on the local hotspot.

#### F. Video Exporter
*   Takes the array of generated QR canvas frames.
*   Utilizes `canvas.captureStream(fps)` and `MediaRecorder(stream, { mimeType: 'video/webm' })`.
*   Draws frames to canvas sequentially using `setTimeout` based on target FPS.
*   Outputs a `.webm` file.

---

## 3. Developer Task List

### Phase 1: Foundation & PWA Setup
*   [ ] Initialize Vite TypeScript project. Configured to output a single minified `index.html` (using `vite-plugin-singlefile`).
*   [ ] Create `public/manifest.json` with `share_target` and `protocol_handlers` configuration.
*   [ ] Write `public/sw.js` to handle basic offline caching.
*   [ ] Implement the `POST /share-target` interception in `sw.js` storing the file in the Cache API.
*   [ ] Build `pwa-setup.ts` to read `?shared=1`, extract the file from the Cache API, and pass it to the UI.
*   [ ] Implement URL parameter detection (`?mode=receive`) to automatically trigger the scanner view.

### Phase 2: QR Stream Engine (Send & Receive)
*   [ ] Build the native Compression/Decompression utility wrapper (`CompressionStream`).
*   [ ] Create a Web Worker (`qr-worker.ts`) to handle payload chunking and QR image generation without freezing the DOM.
*   [ ] Build the `UniversalQRReader` class wrapping `jsQR` and `getUserMedia`.
*   [ ] Implement the frame-collection logic (Map-based, dropped-frame resilient) in the reader.
*   [ ] Wire up the UI to toggle between "Host/Send" and "Scan/Receive" modes.

### Phase 3: Civil Broadcast Tools & Fallbacks
*   [ ] Implement the `video-exporter.ts` module using `MediaRecorder`.
*   [ ] Add "Export to Video (.webm)" button in the Sender UI when a stream is generated.
*   [ ] Build the `micro-reader.ts` generator that outputs the 300-byte standalone HTML file using the native `BarcodeDetector` API.
*   [ ] Add "Download Bootstrap Reader" button in the UI.

### Phase 4: The Android "Bubble" (Tauri)
*   [ ] Initialize Tauri inside the Vite project (`npm create tauri-app`).
*   [ ] Configure Tauri for Android compilation (`tauri android init`).
*   [ ] Write the Rust `TcpListener` local server in `src-tauri/src/lib.rs`.
*   [ ] Expose the `start_local_server` command to the frontend.
*   [ ] Create the "Host on Local Wi-Fi" UI panel that triggers the Tauri command and displays the resulting `http://192.168.x.x:8080` IP address as a static QR code.

---

## 4. `agents.md`

```markdown
# AI Agent / Developer Instructions

Welcome to the QR Stream Suite repository. You are acting as an expert software developer working on this codebase. Read these rules carefully before suggesting or writing any code.

## Core Philosophy
1. **YAGNI (You Aren't Gonna Need It):** Do not over-engineer. If a native browser API exists, use it. Do not import massive third-party libraries unless absolutely necessary.
2. **One-Line Solutions:** Prefer concise, readable, and clever uses of modern web standards over verbose boilerplate.
3. **Offline First:** Assume the user has **zero internet connection**. No CDNs, no external web fonts, no cloud APIs. Everything must be bundled or generated locally.

## Architectural Directives
* **No IndexedDB Boilerplate:** For passing shared files from the Service Worker to the DOM window, DO NOT use IndexedDB or libraries like `idb`. Use the Cache API trick: wrap the `File` in a `Response` object and store it in `caches`.
* **Compression:** DO NOT use `jszip`, `pako`, or `fflate`. You must use the browser's native `CompressionStream` and `DecompressionStream`.
* **QR Reading:** iOS Safari is notoriously bad at the native `BarcodeDetector` API. You must fallback to `jsQR` for the main `UniversalReader`. However, the `Micro-Reader` export relies *strictly* on `BarcodeDetector` to keep the file size under 300 bytes.
* **Video Export:** DO NOT try to compile `ffmpeg.wasm`. Use the native `canvas.captureStream()` and `MediaRecorder` APIs to generate `.webm` files.
* **Tauri Server:** Do not pull in heavy Rust web frameworks like `Axum` or `Actix` for the Android app. Use the standard library `std::net::TcpListener` for the local HTTP server.

## Troubleshooting & Commits
* Always include descriptive console.log statements prefixed with the module (e.g., `[PWA SW]`, `[Universal Reader]`, `[Tauri Server]`). This is crucial for debugging on mobile devices where DevTools are hard to access.
* Output full code blocks for updated files so the user can easily copy/paste to overwrite existing files.
* Push back if the user requests a feature that violates the offline-first or YAGNI principles (e.g., suggesting a signaling server or Firebase integration).
```
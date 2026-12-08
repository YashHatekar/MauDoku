# MauDoku — Cozy Cat Logic Puzzle

An original, ad-free, OS-independent cat placement logic puzzle web app built for iOS Safari, Android, and desktop browsers.

## Features
- **Zero ads, zero trackers, zero dependencies** — pure HTML, CSS, and JavaScript.
- **900 Expanded Static Levels (930 Total):**
  - **Normal (`6×6`):** 30 deterministic levels
  - **Hard (`7×7`):** 300 deterministic levels
  - **Ultra (`8×8`):** 300 deterministic levels
  - **Master (`9×9`):** 300 deterministic levels
  - Plus **unlimited random puzzles** on any difficulty.
- **Guaranteed Unique Solutions:** Every static and random puzzle is verified by a backtracking solver so there is always exactly one valid answer.
- **12 Distinct Cat Faces:** 12 unique inline SVG cat face designs ensure every cat placed on a board (up to `9×9`) renders with its own distinct face.
- **iPhone & Touch Friendly:** Tap to cycle (`✕` → Cat → Empty), drag across cells to quickly mark `✕`, **Auto-X** enabled by default (automatically crosses out impossible cells when placing a cat, toggleable anytime), **Undo**, **Hint**, **Restart**, synthesized soft sound effects, and full-screen PWA support ("Add to Home Screen" in iOS Safari).

## Running Locally

Start the built-in Node.js server:

```powershell
node server.js
```

It prints both a local URL (`http://localhost:3000`) and your LAN IP URL (`http://<your-ip>:3000`).

- **Same Wi-Fi (iPhone):** Open the `Network` URL in Safari on the iPhone. Tap **Share → Add to Home Screen** to install it as a full-screen app.
- **Offline Mode (PWA / GitHub Pages):** Host the `public/` folder on GitHub Pages (configured via `.github/workflows/pages.yml` with `public/.nojekyll` and relative asset paths) or any HTTPS static host. Thanks to the built-in Service Worker (`public/sw.js`), visiting the link once and tapping **Share → Add to Home Screen** caches the entire game for **100% offline** play.
- **Single-File Offline Bundle (`maudoku-offline.html`):** A self-contained HTML file with all CSS, JS, and SVG embedded. Works directly offline on desktop and Android browsers. (Note: iOS's built-in Files preview restricts JavaScript in local `.html` files, so for iPhone, the HTTPS PWA "Add to Home Screen" method above is the smoothest offline experience.) You can rebuild `maudoku-offline.html` anytime with `node build-offline.js`.

## GitHub Pages Deployment

The repository includes `.github/workflows/pages.yml` and `public/.nojekyll` to automatically deploy `public/` to GitHub Pages on pushes to `main` (and via manual `workflow_dispatch`). All asset, manifest, and Service Worker paths in `public/` are relative (`./`) so the app runs cleanly both at root (`/`) and under a repository subpath (`/MauDoku/`).

# MauDoku — Cozy Cat Logic Puzzle

An original, ad-free, OS-independent cat placement logic puzzle web app and offline PWA built for iOS Safari, Android, and desktop browsers.

**Play Live:** https://yashhatekar.github.io/MauDoku/  
**Current Version:** `v1.6.0`

## Rules
1. Place exactly **1 cat** in every **row**, every **column**, and every **colored region**.
2. **No two cats may touch** — not horizontally, vertically, or diagonally.
3. You have **3 lives** per level: placing a cat in an incorrect cell triggers a red-X to cat-skull animation and costs 1 life. Losing all 3 lives shows **"The Kitties ran away!!!"** and prompts you to restart the level.

## Features
- **Zero ads, zero trackers, zero runtime dependencies** — pure HTML, CSS, and JavaScript.
- **2,130 Guaranteed Unique-Solution Static Levels** across 8 board sizes + **unlimited random puzzles**:
  - **Normal (`6×6`):** 30 levels
  - **Hard (`7×7`):** 300 levels
  - **Ultra (`8×8`):** 300 levels
  - **Master (`9×9`):** 300 levels
  - **Grand (`10×10`):** 300 levels
  - **Legend (`11×11`):** 300 levels
  - **Mythic (`12×12`):** 300 levels
  - **Cosmic (`13×13`):** 300 levels
- **14 Distinct Cat Faces:** Every cat placed on a board (up to 13×13) renders with a unique inline SVG cat face (`public/cats.js`), plus a top **Cat Progress Tab** showing solved cats and remaining colored region silhouettes.
- **Tactile Cozy UI & Light/Dark Mode:** Borderless rounded-square textured matte tiles, pure white chonky `✕` marks, and automatic/toggleable Light & Dark mode.
- **Smart Controls:** **Auto-X** enabled by default, tap cycling (`✕` → Cat → Empty), drag-to-mark `✕`, **Undo**, **Hint**, **Restart**, synthesized Web Audio sound effects, haptic/vibration feedback on correct cat placements & wins, and victory confetti.
- **Automatic Local & Mid-Puzzle Auto-Save:** Completed levels, best times, preferences, and unfinished mid-puzzle boards (marks, cat faces, remaining lives, and elapsed timer) are saved automatically in `localStorage`.
- **iPhone Offline PWA:** Real `180×180` (`apple-touch-icon.png`) and `512×512` (`icon-512.png`) split Ginger-Tabby / Cat-Skull icons + Service Worker (`public/sw.js`) for full-screen offline play after tapping **Share → Add to Home Screen** in iOS Safari.

## Local Development

```powershell
# Start local web server (binds to 0.0.0.0:3000)
npm start

# Rebuild the standalone single-file offline bundle (maudoku-offline.html)
npm run build:offline

# Run full unit + solver + headless browser E2E test suite
npm test
```

## Offline Play
- **iPhone (Recommended):** Open https://yashhatekar.github.io/MauDoku/ once in Safari and tap **Share → Add to Home Screen**. The Service Worker caches all assets so the app works 100% offline, even in Airplane Mode.
- **Android & Desktop (Single File):** Open [maudoku-offline.html](./maudoku-offline.html) directly in any browser with zero server required.

## Versioning & Deployment
- Releases are tracked with annotated Git tags (`v1.5.0`, etc.) matching `package.json` and the in-app version badge.
- Pushing to `main` automatically deploys `public/` to GitHub Pages via `.github/workflows/pages.yml`.

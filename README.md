# NEXUS ENGINE — POWERED BY PIXBLIX

NEXUS ENGINE is an extensible game-development project. POWERED BY PIXBLIX is the permanent product attribution.

> Status: Installable web-editor foundation. This is not yet a complete universal game engine or native Android/Windows release.

## Implemented
- React, TypeScript and Vite editor shell.
- Interactive Three.js 3D viewport with orbit controls.
- Scene hierarchy, primitive creation and transform inspector.
- Local project save/load and JSON import/export.
- Basic preview mode.
- Google verification and SEO/social metadata.
- Progressive Web App manifest, service worker and offline app-shell caching.
- Installable on supported browsers as a web app (PWA).

## Install on Android
1. Open the deployed HTTPS website in Chrome.
2. Wait for the page to finish loading once while online.
3. Open Chrome's menu and choose **Install app** or **Add to Home screen** (the wording depends on Chrome version).
4. Launch NEXUS ENGINE from the home screen. The app shell can reopen offline after it has been cached; browser storage remains local to that device.

PWA installation is not an APK. A signed Android APK/AAB and a Windows installer have not been built in this repository yet.

## Run locally
Requires Node.js 24+ and npm.
    npm install
    npm run dev

## Verify
    npm run typecheck
    npm test
    npm run build

## Known limitations
AI/MCP provider connections, native Android APK/AAB export, Windows packaging, full runtime isolation, physics, animation, audio, multiplayer, plugin sandboxing, cloud collaboration and a complete production game-runtime are not implemented. Browser storage is a development convenience, not a cloud-synced project filesystem. PWA offline mode caches the web application shell and is not a full offline asset pipeline.


## Installable builds

- **Android APK:** GitHub Actions workflow `NEXUS ENGINE Android APK` builds a sideloadable debug APK. Download it from the successful workflow run's Artifacts section.
- **Windows installer:** GitHub Actions workflow `NEXUS ENGINE Windows Installer` builds an x64 NSIS installer (`.exe`). Download it from the successful workflow run's Artifacts section.
- **Web/PWA:** the Vercel deployment remains available for browser installation.

The Android debug APK is for direct testing/installation; a Play Store release requires a separately signed release build and signing credentials. The Windows installer is built on a Windows runner. These artifacts are not considered ready until their respective workflows complete successfully.

# NEXUS ENGINE — POWERED BY LUMONEXA

NEXUS ENGINE is an evolving game-engine foundation and editor. The Lumonexa brand attribution is used across the web editor, PWA metadata, desktop package metadata and standalone player.

## Verified baseline

- Web editor deployment: https://nexus-engine-pixblix.vercel.app/
- CI previously passed type-checking, unit tests and the web production build.
- The editor supports 3D primitive scenes, local project JSON import/export, AI provider adapters and an early Play Test.
- The editor Play Test is a prototype; it is not the standalone player described below.
- Android editor-shell builds and Windows installers must not be confused with exported user games.

## Standalone player foundation

- `player.html` is a separate Vite entry point from the editor.
- `PlayerRuntime` loads a validated `NexusProject`, creates a Three.js scene, initializes runtime bodies, runs fixed-step movement/gravity and follows the selected player object with a camera.
- The first non-plane primitive is currently selected as the controllable player; plane objects are treated as static ground/geometry.
- Keyboard controls: WASD or arrow keys to move, Space to jump, Escape to exit.
- This is an initial playable runtime slice. The physics implementation is still the existing AABB character-physics foundation, not a complete rigid-body engine. Advanced materials, animation, audio, UI, save systems, streaming, triggers, navmesh and multiplayer are not included yet.

## Editor project to Android game APK

1. In NEXUS Editor, export the project as a `.nexus.json` file.
2. On a development computer with Node.js/npm, Android Studio command-line tools and a JDK installed, run:

       npm install
       npm run android:export -- ./path/to/project.nexus.json

3. The export script validates the project and object references before packaging, builds the standalone player entry, configures/synchronizes Capacitor, and runs the Android Gradle debug build.
4. The resulting APK is written to:

       android/app/build/outputs/apk/debug/app-debug.apk

This first pipeline creates a **debug-signed APK for sideload testing only**. It is not a Play Store release, does not create an AAB, and does not provide production signing. Release keystore integration, AAB generation, store compliance and physical Android QA remain separate required work. Export currently supports the version-1 box/sphere/plane scene format; imported editor-only model assets are not yet bundled into the player export.

## Run and verify

       npm install
       npm run typecheck
       npm test
       npm run build

The production build emits both the editor and `player.html` entry points. CI success is required before merging. A green web build does not prove Android installation, gameplay quality, performance or production release readiness.

## Remaining production work

- Expand runtime lifecycle and component APIs; run gameplay scripts safely per frame.
- Upgrade physics beyond the current static-AABB movement foundation.
- Add touch controls, configurable input actions, collision layers, triggers and runtime diagnostics.
- Package referenced models, textures, audio, fonts and other assets in exported games.
- Add Android release signing and AAB output, then install and test on real Android devices.
- Add Windows standalone game export and signing.
- Add animation, audio, gameplay UI, save/load, performance profiling and memory budgets.
- Complete security review, accessibility checks, dependency remediation and broader regression coverage.
- Validate the AI Bridge's approved editor actions against the new runtime and export pipeline.

## AI provider plugins

The AI Bridge supports provider adapters for OpenAI-compatible APIs, Anthropic and Google Gemini. Credentials are held in browser memory and are not persisted by NEXUS; they can be inspected on the device running the browser. Do not store API keys in project files or use shared devices for secrets. AI-generated editor actions require explicit user approval before they are applied.

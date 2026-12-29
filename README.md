# NEXUS ENGINE — POWERED BY PIXBLIX

NEXUS ENGINE is an early-access game-engine foundation and editor prototype. POWERED BY PIXBLIX is the permanent product attribution.

## Verified status (2026-12-16)
- Vercel production deployment: READY at https://nexus-engine-pixblix.vercel.app/.
- Web CI: the recorded type-check, tests and production build passed.
- Android: GitHub Actions produced a debug-signed APK for sideload testing; it is not a Play Store release build.
- Windows: GitHub Actions produced an x64 NSIS installer; physical Windows installation QA and code signing remain outstanding.
- Latest Vercel runtime-error check: no errors found in the selected seven-day window. This is not a substitute for device and gameplay QA.

## Implemented foundation
- React, TypeScript, Vite and Three.js editor with a 3D viewport, grid, lighting and orbit controls.
- Scene hierarchy, cube/sphere/plane creation, object selection, transform and color inspection.
- Project controls: new, open/import, rename from the project title field, save and JSON export.
- Object controls: rename, duplicate and delete with confirmation.
- Editor settings: local auto-save, viewport grid visibility and viewport background color; preferences persist on this device.
- Local browser project saving and JSON import/export.
- Basic Play Test movement prototype with keyboard movement, jump and camera follow.
- Engine core with entities, components, scenes and a frame-driven runtime.
- Prototype physics: gravity, forces, damping, ground contact and basic axis-aligned box contacts. Not a complete rigid-body solver.
- Starter script editor with a restricted command interpreter; not a full scripting runtime or debugger.
- Initial Supabase cloud project feature: email/password account creation and sign-in, project save/load, and per-user Row Level Security. CI and end-to-end account/cloud-save verification are still pending.
- PWA manifest, service worker, install prompt and basic SEO/social metadata.

## Not production-complete
- Complete standalone game runtime and editor-to-game export pipeline.
- Full 2D engine and complete 3D workflows.
- Production-grade physics, collision layers, triggers and solver validation.
- Complete scripting runtime, debugger and safe script isolation.
- Asset import/management for models, textures, sprites, audio and fonts.
- Animation, audio, input-action mapping and gameplay UI systems.
- Reproducible Web, Android and Windows game export from inside the editor.
- Android release signing/AAB, Windows code signing and physical-device QA.
- Local-network multiplayer and collaboration. The AI Bridge now has pluggable provider adapters for OpenAI-compatible APIs, Anthropic Claude and Google Gemini; full tool/agent orchestration and a public plugin marketplace are not yet implemented. Cloud sync is an initial implementation, not yet fully release-verified.
- Plugin sandbox permissions, performance profiling, accessibility and expanded security review.

## Install the web app
Open the HTTPS site in a supported browser, let it load once online, then use Install app or Add to Home screen when offered. Offline caching currently covers the app shell, not a complete offline asset pipeline. PWA installation is separate from the Android APK.

## Run locally
Requires a compatible Node.js version and npm.

    npm install
    npm run dev
    npm run typecheck
    npm test
    npm run build

## Artifact notes
The Android workflow currently produces a debug-signed APK. A Play Store release requires a separately configured and securely signed release build. The Windows workflow produces an unsigned installer; publisher signing and installation QA remain outstanding. Workflow success does not establish store or enterprise release readiness.

## Project data
Projects are stored locally in the browser and can be exported as a .nexus.json file. Signed-in users can also save and load project snapshots through Supabase; row-level security restricts access to each owner. This first cloud-sync slice still requires successful CI and real-account end-to-end testing. Do not store secrets in project files.


## AI Bridge provider plugins (early access)

Open the AI Bridge from the editor and select a provider plugin:
- **OpenAI-compatible API:** OpenAI API, OpenRouter, Groq, DeepSeek, Mistral, Together, Fireworks, Ollama and LM Studio. Enter the endpoint and model required by your chosen service.
- **Anthropic Claude:** native Messages API adapter.
- **Google Gemini:** native generateContent API adapter.

The provider registry is extensible. Import the shared \`aiProviderRegistry\` from \`src/engine/ai/AIProviderPlugins\` during application startup and call \`register(plugin)\` with an implementation of \`AIProviderPlugin\`. The plugin's \`create(config)\` method returns an \`AIProvider\` that implements \`generate(request, signal)\`. See \`AIProvider.ts\` and \`AIProviderPlugins.ts\` for the contracts and built-in adapters.

The bridge sends the current project context to the selected provider. Credentials are held in browser memory and are not persisted by NEXUS, but can be inspected on the device running the browser; this is not a secure server-side key vault. Do not use shared devices or put provider secrets in project files. A ChatGPT subscription does not itself provide OpenAI API access; API access is separate. AI-generated editor actions are validated and require the user's explicit Apply action.

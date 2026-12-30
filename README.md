# NEXUS ENGINE — POWERED BY LUMONEXA

NEXUS ENGINE is an evolving general-purpose game-engine editor and runtime foundation.

## Current verified scope

- Three.js editor with primitive scene creation, object transforms, project JSON import/export and local project storage.
- AI provider adapters for OpenAI-compatible APIs, Anthropic and Google Gemini. AI-proposed editor commands require explicit user approval before application.
- Separate Vite player entry that loads validated version-1 projects and provides basic keyboard/touch-ready movement, gravity and camera follow.
- Android export workflow that packages the standalone player as a debug APK and debug AAB for testing.
- Lumonexa branding in the editor, metadata, desktop package and player.

A successful web build does not prove a complete game engine or production release. The current player is an early playable slice using static AABB collision; it is not a full rigid-body physics system.

## Standalone Android game export

1. Export a project from NEXUS as a `.nexus.json` file.
2. On a development computer with Node.js 22, JDK 21 and Android SDK/command-line build tools configured, run:

       npm install
       npm run android:export -- ./path/to/project.nexus.json

3. The exporter validates the version-1 scene format, builds the standalone player, generates Android launcher icons, syncs Capacitor and runs Gradle.
4. Debug artifacts are created at:

       android/app/build/outputs/apk/debug/app-debug.apk
       android/app/build/outputs/bundle/debug/app-debug.aab

These are debug artifacts for sideload/testing, not Play Store releases. The manual `NEXUS User Game Signed Android Export` workflow can sign a repository-hosted `.nexus.json` project after Android signing secrets are configured. Each game name receives a distinct `com.lumonexa.games.*` package ID. Use a fresh checkout when exporting a different game after an Android project has already been generated.

The first player exporter supports only the version-1 box/sphere/plane scene format. Imported GLTF/GLB/OBJ/FBX models and their dependent textures, materials, animation and audio are not yet fully bundled into exported games.

## ChatGPT and other AI connections

### ChatGPT plan connection

The installed Electron desktop build includes a local **Continue with ChatGPT** flow based on OpenAI's published Sign in with ChatGPT open-source protocol. It requests explicit permission for ChatGPT plan usage, validates the returned identity token, keeps OAuth credentials in Electron OS-encrypted storage, refreshes the session and uses the public Responses API with response storage disabled.

- This connection is available in the locally installed desktop app, not the Vercel-hosted web editor.
- ChatGPT plan use is optional and user-consented. It consumes the user's existing eligible plan allowance and is subject to account eligibility and usage limits.
- The ChatGPT connection does not provide access to the user's ChatGPT conversations or memories.
- Disconnect attempts to revoke the remote session and always removes the local encrypted profile.
- The web editor continues to support OpenAI API-key connections and other configured provider plugins. OpenAI API billing is separate from ChatGPT plan usage.

### Other providers

The AI Bridge includes OpenAI-compatible endpoints (including OpenRouter, Groq, DeepSeek, Mistral, Together, Fireworks, Ollama and LM Studio), plus native Anthropic and Gemini adapters. API keys entered in the web editor are held in browser memory only; browser memory is not a secure key vault. Do not use shared devices for API credentials.

## Verification commands

       npm install
       npm run typecheck
       npm test
       npm run build

The Android export workflow separately builds the quickstart game APK/AAB. CI is necessary but not sufficient: install and gameplay tests on real Android devices are still required.

## Remaining production gates

- Complete renderer/runtime integration, component lifecycle, gameplay scripting, scene serialization and runtime/editor parity.
- General rigid-body physics, collision layers, triggers, navigation, animation, audio, UI, save/load, streaming and profiling.
- Full asset dependency graph and packaging for models, textures, materials, animation, audio and fonts.
- Android export regression tests, signed APK/AAB release, installation/update/uninstall tests and Play Console compliance.
- Windows game export, code signing and real-device QA.
- Hotspot/Wi-Fi multiplayer transport, session discovery, authentication, synchronization, reconnect and network security.
- Secure credential storage and security review on supported OSes; dependency audit remediation.
- Physical Android/Windows performance, memory, heat, stability and accessibility testing.
- Public system requirements, privacy disclosures, known limitations and support process.

Do not describe NEXUS as fully production-ready until the release gates are evidenced on supported devices.


### Authored GIN1 terrain input (feature branch)

The runtime terrain renderer exposes `TerrainChunkRenderer.createHeightfieldChunk()` for validated regular-grid heightfield buffers. The new `src/engine/runtime/Gin1TerrainAdapter.ts` accepts the structural output of GIN1's `gameplay/terrain-mesh.mjs`, imports the authored positions/normals/UVs into three decimated LOD levels, and provides bilinear world-space height sampling for collision/placement systems. Adapter tests cover height sampling, malformed input and creation of a NEXUS authored LOD chunk.

The `PlayerRuntime` now accepts an optional `terrainMeshProvider(chunkX, chunkZ, chunkSize)` callback. When supplied, requested chunks are built from actual GIN1 mesh buffers instead of NEXUS procedural terrain, cached for bilinear terrain-ground collision, and unloaded with the streaming window. `GameRuntime` supports a sampled ground-height callback. `resolveGin1TerrainPlacement()` provides terrain-aware world positions for NPCs, vehicles and props. GIN1 mesh generation now emits deterministic per-vertex biome IDs (grass, sand, rock, snow); NEXUS converts those IDs into vertex-color material tints preserved through LOD decimation.

This is a tested runtime integration API, but the current exported GIN1 project package does not yet serialize and automatically inject a terrain provider into `PlayerRuntime`; the game host must supply the callback and its actual GIN1 chunk loader. The biome colors are a first surface-material layer, not a complete texture/splatmap system. Native Android hotspot/Wi-Fi transport, road/foliage systems, NPC/vehicle gameplay systems, signed release validation and physical-device QA remain production gates.

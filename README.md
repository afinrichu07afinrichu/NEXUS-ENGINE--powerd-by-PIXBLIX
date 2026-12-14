# NEXUS ENGINE — POWERED BY PIXBLIX

NEXUS ENGINE is an extensible, AI-ready game development environment. POWERED BY PIXBLIX is the permanent product attribution.

> Status: Foundation milestone only. This repository is not yet a production-ready universal game engine.

## Implemented foundation
- React, TypeScript and Vite editor shell.
- Interactive Three.js 3D viewport.
- Scene hierarchy and transform inspector.
- Local project save/load.
- JSON project import/export.
- Basic preview mode.
- Unit-test foundation and GitHub Actions CI.

## Architecture
- Editor UI: React and TypeScript.
- Scene model: versioned serializable project data.
- Initial renderer: Three.js behind a planned renderer boundary.
- AI Bridge: planned server-side provider adapters, MCP transport and scoped command permissions.
- Native hosts: Android and Windows packaging integrations are planned.
- Exporters: Web first, then verified Android and Windows toolchains.

## Requirements
Node.js 20+ and npm 10+.

## Run locally
    npm install
    npm run dev

## Verify
    npm run typecheck
    npm test
    npm run build

## Known limitations
AI/MCP connections, Android APK/AAB export, Windows packaging, full runtime isolation, physics, animation, audio, multiplayer, plugin sandboxing and cloud collaboration are not implemented yet. Browser storage is an early development convenience, not a durable project filesystem.

See docs/ARCHITECTURE.md and docs/ROADMAP.md.

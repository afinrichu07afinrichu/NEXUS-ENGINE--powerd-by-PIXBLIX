# NEXUS ENGINE Roadmap

Status labels are evidence-based. A feature is not complete merely because its UI exists.

## Foundation
- [x] React/TypeScript/Vite repository foundation
- [x] Versioned scene data model
- [x] Basic 3D viewport
- [x] Scene hierarchy and inspector
- [x] Local save/load and JSON import/export
- [x] Unit-test and CI configuration
- [ ] Execute CI and verify clean build on GitHub

## Runtime and editor
- [ ] Renderer adapter abstraction and runtime isolation
- [ ] Transform gizmos, camera controls and multi-selection
- [ ] Durable project filesystem and autosave recovery
- [ ] Asset browser and import validation
- [ ] Script editor and diagnostics
- [ ] Physics, audio and animation integration

## Universal AI Bridge
- [ ] Provider SDK and server-side secret storage
- [ ] MCP client/server transport
- [ ] Provider health checks and model discovery
- [ ] Permission-scoped engine command API
- [ ] Approval, undo, backups and audit log
- [ ] Integration tests with real configured providers

## Platform exports
- [ ] Web production export and browser compatibility
- [ ] Android host and APK/AAB toolchain
- [ ] Windows desktop host and packaging
- [ ] Device-level export validation

## Advanced systems
- [ ] Terrain and world streaming
- [ ] Multiplayer test infrastructure
- [ ] Plugin SDK and isolation
- [ ] Collaboration and cloud sync
- [ ] Performance profiling and optimization

## Release gate
NEXUS ENGINE must not be labelled production-ready until critical roadmap items are implemented, automated checks pass, and Android/Windows/Web artifacts are built and tested on target platforms.

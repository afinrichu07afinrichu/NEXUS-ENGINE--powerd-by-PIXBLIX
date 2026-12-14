# NEXUS ENGINE Core

Original engine-owned runtime foundation, branded **POWERED BY PIXBLIX**.

## Current core API
- `Component`: attach/detach lifecycle and per-frame update hook.
- `Transform`: position, Euler rotation, scale and matrix generation.
- `Entity`: identity, component registry and activation state.
- `Scene`: entity ownership and scene update.
- `EngineRuntime`: scene registration, scene switching and host-driven updates.

## Design boundary
The core is deliberately independent of the React editor. Platform hosts will provide frame scheduling, rendering backends, input, storage and export adapters. Three.js remains the current editor viewport renderer; it is not represented as a custom rendering backend.

## Not implemented yet
Physics, collision, audio, animation, scripting/VM, 2D renderer, native platform builds, multiplayer, asset import pipeline, AI/MCP bridge and production game packaging.

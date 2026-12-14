# NEXUS ENGINE Core

Original engine-owned runtime foundation, branded **POWERED BY PIXBLIX**.

## Implemented foundation
- `Component`: attach/detach lifecycle and per-frame update hook.
- `Transform`: position, Euler rotation, scale and matrix generation.
- `Entity`: identity, component registry and activation state.
- `Scene`: entity ownership and scene update.
- `EngineRuntime`: scene registration, scene switching, bounded frame updates.
- `PhysicsBody`: mass, velocity, acceleration, force, gravity toggle and damping.
- `BoxCollider`: local box dimensions and offset.
- `PhysicsWorld`: gravity integration and horizontal ground-plane response.

## Physics scope
This is an initial in-house physics foundation, not a complete rigid-body solver. It currently handles dynamic-body integration, forces, damping, a ground plane and basic box-ground contact. Pairwise collision detection/response, joints, continuous collision detection and a physics debugger remain future work.

## Design boundary
The core is independent of the React editor. Platform hosts provide frame scheduling, rendering backends, input, storage and export adapters. Three.js remains the current editor viewport renderer; it is not represented as a custom rendering backend.

## Not implemented yet
Production 2D renderer, custom 3D rendering backend, full collision solver, animation, audio, scripting/VM, native Android APK/AAB builds, Windows packaging, multiplayer, asset import pipeline, AI/MCP bridge, cloud collaboration and production game packaging.

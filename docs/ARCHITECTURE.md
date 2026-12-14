# NEXUS ENGINE Architecture

## Foundation milestone
The current application is a web-hosted editor foundation. React owns editor state and panels. The scene model is plain, versioned TypeScript data. Three.js is the first viewport renderer.

## Architectural boundaries
1. Project model: serializable project and scene data; renderer objects never belong in project files.
2. Editor: selection, hierarchy, inspector, project lifecycle and user interaction.
3. Renderer adapter: translates scene data into a live Three.js scene. Future renderer implementations must conform to a documented adapter contract.
4. Runtime host: planned isolated play/stop lifecycle; current preview is a basic viewport mode.
5. AI Bridge: planned server-side provider adapters and permission-checked engine command API. Provider secrets must never ship to browser code.
6. Native hosts: planned Android and Windows shells/build integrations.

## Security principles
- Validate imported project data before accepting it.
- Treat AI instructions as untrusted input.
- Route AI actions through allowlisted commands.
- Require explicit confirmation for destructive file or scene operations.
- Keep provider credentials on a trusted server or OS secure storage.
- Record tool calls and results for auditability.

## Project format
Current format version: 1. Future schema changes require explicit migrations.

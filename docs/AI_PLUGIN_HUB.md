# NEXUS ENGINE AI Plugin Hub

## Goal

Let each NEXUS user connect an AI service they choose and use it as an assistant for the currently open game project. This is a general engine capability; it is not restricted to GIN 1.

## Current implementation slice

- Provider-neutral `AIProvider` interface and `AIBridge`.
- Provider picker with presets for OpenAI, DeepSeek, OpenRouter, Groq, Mistral, xAI, Together AI, Fireworks AI, Ollama and LM Studio.
- Presets use the OpenAI Chat Completions-compatible protocol. The user must enter a model identifier available to their provider account.
- Custom OpenAI-compatible endpoint option.
- API key is held in the panel's memory for the active connection and cleared on disconnect/close; it is not written to local storage by this panel.
- AI scene edits are parsed as bounded NEXUS actions, validated against the current project, previewed in the chat and applied only after the user presses Apply.
- Remote endpoints must use HTTPS. HTTP is permitted only for localhost development endpoints.

## Important protocol boundary

This preset list is not a claim that every AI vendor's native API is supported. Providers with different request/response protocols (for example, native Anthropic Messages API) need a dedicated adapter. A provider may also change endpoint availability, model IDs, pricing or account requirements. The preset's endpoint and protocol must be checked against the provider's current documentation before production release.

## Production work still required

1. Add dedicated adapters for native APIs that are not OpenAI-compatible, with provider-specific authentication headers, response parsing, streaming and cancellation.
2. Move paid-provider credentials behind a secure server-side connector or user-controlled secret vault before a public multi-user release. Browser-memory handling avoids local persistence but does not make a key invisible to the browser runtime.
3. Add OAuth where providers support it; never collect or store a user's provider password.
4. Add per-provider connection tests, model discovery where supported, usage/cost visibility, rate limits and quota/error handling.
5. Add plugin permission scopes, project-context sharing controls, data retention controls and audit logs.
6. Run typecheck, unit tests, production build, browser/device QA and security review before merging or deploying.

## User safety and consent

NEXUS must disclose that prompts and selected project context are sent to the chosen provider and governed by that provider's terms. Never send a project without user action. AI-generated edits must remain reviewable and reversible. Do not execute arbitrary model-generated code as part of this integration.

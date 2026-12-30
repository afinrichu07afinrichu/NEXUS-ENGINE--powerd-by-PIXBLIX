# NEXUS ENGINE production release checklist

NEXUS ENGINE — POWERED BY LUMONEXA

## Release workflows

- `.github/workflows/signed-production-release.yml`: a version tag matching `v*.*.*` builds the web editor, signed NEXUS Android APK/AAB, and signed Windows installer. It publishes a GitHub release only after all jobs pass.
- `.github/workflows/android-game-export.yml`: automatically builds the sample standalone player as debug APK and AAB when runtime/export source changes; artifacts are for testing only.
- `.github/workflows/android-game-signed-export.yml`: manually exports a repository-hosted `.nexus.json` project as signed Android APK and AAB. Supply a repository-relative project path when dispatching the workflow.

The release workflows deliberately fail closed if signing credentials are missing. The signed release workflows also fail when npm reports high or critical vulnerabilities anywhere in the build toolchain. Never publish debug artifacts or unsigned installers as production releases.

The dependency audit in the current repository snapshot has reported a critical transitive tar advisory through the Electron packaging toolchain. Electron Builder has been upgraded to 26.18.1 and the legacy Capacitor assets parser has been removed, but the upstream tar compatibility issue still requires a verified upstream fix. Do not bypass the release audit or force an untested major override.

## Required GitHub Actions secrets

Configure these in repository Settings → Secrets and variables → Actions. Never commit signing material or paste it into chat.

### Android

- `ANDROID_KEYSTORE_BASE64`: base64-encoded release keystore file.
- `ANDROID_KEYSTORE_PASSWORD`: keystore password.
- `ANDROID_KEY_ALIAS`: release key alias.
- `ANDROID_KEY_PASSWORD`: key password.

Keep an encrypted, access-controlled backup of the keystore. Losing it can prevent future updates signed with the same application identity. The same Android signing secrets are used by both the NEXUS app release and the standalone user-game release workflow. The game workflow creates a project-name-derived package ID; use a fresh checkout when exporting a different project.

### Windows

- `WINDOWS_CERTIFICATE_BASE64`: base64-encoded code-signing PFX certificate.
- `WINDOWS_CERTIFICATE_PASSWORD`: PFX password.

Use a certificate issued for the publisher identity and protect it as a high-value secret.

## AI provider and ChatGPT account security

- ChatGPT plan sign-in is implemented for the locally installed Electron desktop build only. It uses the published open-source authorization flow: loopback callback on 127.0.0.1, PKCE, state and nonce validation, issued client ID retention, OIDC ID-token verification, explicit `chatgpt.tokens.use.direct` permission, and the public Responses API with `store: false`.
- OAuth tokens are stored in an encrypted file using Electron `safeStorage`; sign-in fails closed when OS-backed encryption is unavailable. Tokens must never enter renderer localStorage, project files, logs, analytics or support transcripts.
- Disconnect removes the local encrypted profile and attempts remote token revocation. Verify revocation behavior on each supported desktop OS.
- ChatGPT plan use is for the local open-source desktop application only. Do not enable the same token-sharing flow in the Vercel-hosted web editor without the required OpenAI approval. ChatGPT plan use consumes the user's existing eligible allowance and is not API-key billing.
- The browser-based editor supports provider API keys, which are kept only in memory and are not a secure vault. For a multi-user hosted service, move provider credentials to a protected backend with per-user authorization, encryption, quotas, audit trails and abuse controls.
- Verify OpenAI, Anthropic, Gemini and OpenAI-compatible providers separately, including denied consent, expired/revoked credentials, token refresh, rate limits, network loss and user-request cancellation.

## Before broad distribution

- Test installation, launch, update and uninstall on supported physical Android devices, including the exported game player.
- Test Windows installation, launch, update and uninstall on supported Windows versions.
- Exercise editor workflows: create/open/save projects, scene/object editing, scripts, runtime play/stop, import/export and recovery from invalid projects.
- Exercise AI Bridge with each configured provider, network failures, cancellation, invalid credentials and explicit approval before project mutations.
- Test PWA installability and offline behavior on supported browsers.
- Verify performance, memory use, accessibility, privacy, backup/restore and security on representative devices.
- Review all development dependency advisories and upgrade or document accepted risks.
- Publish user-facing system requirements, known limitations, privacy policy, support channel and release notes.

## Release status policy

A green CI build is not equivalent to device QA, security certification, Play Store approval or production readiness of every engine subsystem. Record test evidence and known limitations for each release. Do not mark the product fully production-ready until the above checks have been completed and reviewed.

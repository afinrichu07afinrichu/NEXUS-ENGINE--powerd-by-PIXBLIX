# NEXUS ENGINE production release checklist

NEXUS ENGINE — POWERED BY PIXBLIX

## Signed release pipeline

A version tag matching `v*.*.*` starts `.github/workflows/signed-production-release.yml`. It runs type-checking, unit tests, a production dependency audit and a web build, then creates signed Android and Windows packages. The public GitHub release is published only when all required jobs succeed.

The pipeline deliberately fails closed if signing credentials are missing. It must not publish debug APKs or unsigned Windows installers as production releases.

## Required GitHub Actions secrets

Configure these in the repository's Settings → Secrets and variables → Actions. Never commit signing material or paste it into chat.

### Android

- `ANDROID_KEYSTORE_BASE64`: base64-encoded release keystore file.
- `ANDROID_KEYSTORE_PASSWORD`: keystore password.
- `ANDROID_KEY_ALIAS`: release key alias.
- `ANDROID_KEY_PASSWORD`: key password.

Keep an encrypted, access-controlled backup of the keystore. Losing it can prevent future updates signed with the same application identity.

### Windows

- `WINDOWS_CERTIFICATE_BASE64`: base64-encoded code-signing PFX certificate.
- `WINDOWS_CERTIFICATE_PASSWORD`: PFX password.

Use a certificate issued for the publisher identity and protect it as a high-value secret.

## Before broad distribution

- Test installation, launch, update and uninstall on supported physical Android devices.
- Test Windows installation, launch, update and uninstall on supported Windows versions.
- Exercise editor workflows: create/open/save projects, scene/object editing, scripts, runtime play/stop, import/export and recovery from invalid projects.
- Exercise AI Bridge with each configured provider, network failures, cancellation, invalid credentials and explicit approval before project mutations.
- Test PWA installability and offline behavior on supported browsers.
- Verify performance, memory use, accessibility, privacy, backup/restore and security on representative devices.
- Review all development dependency advisories and upgrade or document accepted risks.
- Publish user-facing system requirements, known limitations, privacy policy, support channel and release notes.

## Release status policy

A green CI build is not equivalent to device QA, security certification, Play Store approval or production readiness of every engine subsystem. Record test evidence and known limitations for each release. Do not mark the product fully production-ready until the above checks have been completed and reviewed.

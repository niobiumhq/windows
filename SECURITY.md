# Security Policy

## Local-first privacy

Niobium runs locally on your Windows PC. It has no user accounts, no cloud server, and no telemetry or analytics.

The only network connection the app makes is checking your own Git remote for newer commits (and pulling only when you click **Get newest**).

Before saving or sharing notes, passports, or build films, Niobium scans for common secrets (API keys, tokens, private keys). Automated checks cannot catch everything, so always review what you commit to a public repository.

## Supported versions

| Version | Supported |
|---|---|
| `0.1.x` (preview) | Yes |

## Verifying downloads

1. Download installers only from [GitHub Releases](https://github.com/niobiumhq/windows/releases).
2. Compare the SHA-256 hash against `SHA256SUMS.txt` attached to the release:
   ```powershell
   Get-FileHash .\Niobium_0.1.0_x64-setup.exe -Algorithm SHA256
   ```
3. For releases built via GitHub Actions (starting after `v0.1.0`), verify cryptographic build provenance with the [GitHub CLI](https://cli.github.com/):
   ```powershell
   gh attestation verify .\Niobium_0.1.0_x64-setup.exe --repo niobiumhq/windows
   ```
4. You can also build the app directly from source using the instructions in [README.md](README.md#build-from-source).

## Reporting a vulnerability

Please do **not** open a public issue for security vulnerabilities.

Use GitHub's private vulnerability reporting:
[Report a security vulnerability](https://github.com/niobiumhq/windows/security/advisories/new)

Include:
- Steps to reproduce the issue (or a minimal sample project).
- The Niobium version and Windows version.
- What impact you expect.

We will acknowledge reports as soon as possible and coordinate a fix before public disclosure.

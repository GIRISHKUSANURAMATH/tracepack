# Security

## Reporting a vulnerability

This developer preview has no guaranteed response time or long-term support window. Include the affected version, browser, expected and actual results, impact and minimal steps using synthetic data. Identify whether the problem involves capture, import or live replay.

Use **Security → Report a vulnerability** if the repository offers private reporting. If it is unavailable, ask the maintainer for a private channel without disclosing the issue. Do not post vulnerability details, traces, screenshots, credentials or profiles in a public issue. Wait for a private channel before sharing sensitive evidence.

## Installation and use

The esbuild development dependency declares `node install.js`. It normally checks the platform-specific executable. A missing binary can trigger a separate npm installation or a direct download and execution. The version check alone cannot authenticate that download. Review the pinned package and lifecycle policy before installation. Do not grant blanket script permissions to suppress a warning.

Restrict capture and replay to trusted test environments. Do not run unreviewed archives against production or privileged services. A button click or even a GET can cause side effects. Verify ordinals, use a disposable fixture and inspect steps before playback.

The worker restricts control messages to the extension popup. Page code may spoof console signals or interfere with instrumentation. Treat recordings as evidence to investigate, never as authenticated logs. Screenshots can show any visible information. Storage is local and unencrypted. The import check rejects noncanonical archives but cannot detect a deliberately regenerated valid package.

The CLI requires a user-supplied HTTP URL on 127.0.0.1. It blocks service workers, closes routed WebSockets and accepts only same-origin GET requests in its Playwright request handler. Playwright routing is not a network isolation boundary. Use trusted fixtures only. The E2E harness enables extension debugging solely in a fresh automated test profile. Never point it at a personal browser profile.

## Local review notes

Replay rejects initial URLs with credentials, queries or fragments. The request handler disables automatic redirects and rejects 3xx responses. It does not sanitize content served by the selected local application. The import path uses insert-only writes so a stale dashboard cannot replace an existing capture. Browser screenshot checks compare the active tab, window and URL before and after capture. This cannot guarantee that every pixel is safe.

## Permissions and data retention

- activeTab grants temporary access when the user invokes the extension. No persistent host list or automatic content scripts are declared. The worker accepts recording events only from the selected tab's main frame and matching origin.
- scripting injects the isolated observer and the page-world console wrapper. The wrapper signals error categories without forwarding console arguments. The page can imitate these signals.
- storage.session holds the active tab, recording ID and origin. IndexedDB holds saved sessions and local screenshots. Export exclusions apply to future exports and leave local data intact.

A malicious or noisy page could spoof events, exhaust recording limits or interfere with the page-world wrapper. Keep the viewer on a trusted loopback origin. Another program serving the same local origin later could access that origin's browser storage. Delete recordings after use. Never publish generated browser profiles.

## Archive and release checks

The v1 writer emits uncompressed members with fixed names. The reader limits input to 2,000,000 bytes, checks the session member and schema, and requires byte equality with a regenerated archive. It never decompresses input or executes stored markup. This format detects accidental damage but provides no signature, encryption or proof of origin. The project no longer depends on fflate.

Before publishing, run npm ci and npm audit with registry access, including development dependencies. Inspect advisories and review changes before upgrading. Offline tests and lockfile integrity do not establish that dependencies are free of known vulnerabilities.

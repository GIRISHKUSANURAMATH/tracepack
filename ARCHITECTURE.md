# Architecture

## Design references

[rrweb](https://rrweb.com/) offers embedded session recording and replay. [Playwright Trace Viewer](https://playwright.dev/docs/trace-viewer) connects test actions to snapshots, logs and network evidence. The integration question here is how a tester with an ordinary browser tab can hand a developer a small, reviewable failure record without installing a site SDK or sharing full DOM content. TracePack deliberately sacrifices visual fidelity and selector precision for a smaller disclosure surface. This is a design tradeoff, not a claim that other tools lack privacy controls.

## Flow

- The Manifest V3 popup requests user-initiated activeTab access. The [scripting API](https://developer.chrome.com/docs/extensions/reference/api/scripting) injects observe.ts into the isolated world. console.ts in MAIN forwards argument-free signals from console.error, error and unhandledrejection. Stop restores the original function if still wrapped.
- observe.ts reports trusted click and change events, aggregates DOM changes every 250 ms, polls for route changes and reads resource timing. Button ordinals avoid capturing selector strings.
- worker.ts serializes messages, checks the sender against the recorded tab, top frame and origin and assigns elapsed milliseconds. storage.session keeps the active pointer across worker suspensions. storage.ts persists sessions in IndexedDB. [captureVisibleTab](https://developer.chrome.com/docs/extensions/reference/api/tabs) runs on explicit request. Pixel data is kept separately from portable events.
- privacy.ts defines the shared Zod schema, allowlist and report. package.ts validates the stored session and compares the complete canonical archive. zip.ts writes only fixed v1 member names without compression. dashboard.tsx and cli.ts use the same validation functions.
- React renders the extension dashboard and standalone viewer. The toolbar popup uses plain HTML and a bundled TypeScript entry point. The Node server serves only fixed static routes and a failing fixture endpoint. There is no upload route. replay.ts creates an isolated Playwright browser and compares observed categories and response codes.
- esbuild bundles browser code locally and emits Node ESM entry points. Strict TypeScript covers src. Node's test runner handles unit tests. Playwright exercises the production extension bundle.

## Constraints

Sessions are rewritten per event and loaded together in the viewer. Large galleries can consume memory. The 2,000-event and eight-frame limits bound individual sessions. Browser quotas still apply. Improve this with append-only records and lazy image reads before scaling.

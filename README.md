# TracePack

**Capture once. Reproduce anywhere.**

**v0.1.0 — Developer Preview**

Privacy-first browser debugging toolkit for capturing, inspecting, exporting and replaying reproducible debugging sessions.

Use the Chromium extension to record a bug on a trusted test page. Share a filtered ZIP, inspect the timeline offline, then use the CLI to check whether a matching local test page produces the same errors. Automated replay supports native button clicks only.

![Real extension recording of checkout failure](docs/overview.png)

## Quick start

Use Node.js 24.2 or later in the 24.x series and npm 11. Run these commands in Windows PowerShell from a clean checkout. Review your installation policy first. esbuild 0.25.12 declares a native binary setup script, and npm can run lifecycle scripts during installation. Keep the platform-specific optional dependencies available. See [installation considerations](SECURITY.md).

```powershell
npm.cmd ci
npx.cmd playwright install chromium
npm.cmd run build
npm.cmd start
```

Open http://127.0.0.1:4173/ for the standalone viewer. The demo at http://127.0.0.1:4173/demo intentionally fails discount lookup and checkout. Stop the server with Ctrl+C. The viewer and extension use separate IndexedDB databases. Transfer a session between them with a ZIP.

### Try the included recording

Choose **Import ZIP** and open [examples/demo.zip](examples/demo.zip). This synthetic checkout session contains 11 real events. In Network, inspect the failed discount request (HTTP 503). In Console, check the two error categories. Open **Screenshots** to see a masked layout of the controls. Compare [the exported report](examples/report.json) with [the replay result](examples/replay.json). Replay skipped the dummy password and clicked two buttons. The same three failure signals appeared, in a different order.

### What travels in a ZIP

TracePack records elapsed times, document and route transitions, button positions in document order, other click and field-change categories, three error categories, resource type and timing, available status codes, and aggregate DOM mutation counts. It does not store typed values, page URLs, raw console messages, request bodies, headers or cookies in the portable event log. A password change is counted only when a change event fires.

A screenshot is a separate, explicit action. Raw JPEGs stay in the local extension database and can show private information. The ZIP includes a schematic layout of selected elements, never the JPEG. Inspect Privacy before sharing. Settings can exclude entire event categories from future exports. ZIP verification checks canonical structure and corruption, not authorship. Use original v1 archives without repacking.

### Record

1. Open chrome://extensions or brave://extensions, turn on Developer mode, choose Load unpacked and select **dist/extension**. Reload the extension after rebuilding.
2. Open the demo, click the toolbar action and choose **Start capture**. Type a dummy password, press Tab, then click **Apply discount** and **Place test order**. Pause briefly after each.
3. Reopen the action. Save a screenshot only after checking visible content. Stop capture and open the dashboard. Refresh sessions for changes.
4. Use the activity map or event stream to inspect the HTTP 503 and error categories. Check Screenshots, then Privacy. Exclude categories as needed. Export ZIP and import it in the standalone viewer.
5. In Replay, step through recorded events. Use the CLI below to actually run buttons on a trusted disposable replica. Review button positions first. Even a local click can change data. Use the bundled demo or a disposable replica.

### CLI

Run from another terminal while the demo server is running. The commands use the included recording. Substitute your own reviewed archive when needed.

```powershell
node dist/cli.mjs validate examples/demo.zip
node dist/cli.mjs info examples/demo.zip
node dist/cli.mjs inspect examples/demo.zip
node dist/cli.mjs report examples/demo.zip > report.json
node dist/cli.mjs replay examples/demo.zip http://127.0.0.1:4173/demo --step
node dist/cli.mjs replay examples/demo.zip http://127.0.0.1:4173/demo > reproduction.json
```

Step mode pauses before each supported click. Enter continues and any nonempty answer cancels. Field changes and non-button clicks are logged as manual steps and skipped. Navigation events are not executed. Use a direct, successful URL without credentials, query strings, fragments or redirects. Exit 1 means invalid input or execution error. Exit 2 means a failed click, differing evidence, or insufficient evidence. A match requires at least one expected signal, at least one successful button click, no failed clicks and the same counts for each expected error category and fetch/XHR status. Order and timings are ignored. Replay observes page errors and console errors plus fetch/XHR statuses until 500 ms after the last action. Rejected promises may appear as page errors and later signals can be missed. Review manual steps even when signals match. A match cannot establish identical application state.

### Checks

```powershell
npm.cmd run check
npm.cmd run lint
npm.cmd run build
npm.cmd test
npm.cmd run e2e
```

The E2E harness needs recent Chromium with the extension testing protocol and free port 4188. Set TRACE_BROWSER to an existing trusted Chromium executable to override Playwright's bundled browser. The harness uses a fresh profile under artifacts, grants the extension action on the demo tab, drives the popup document and writes fresh screenshots, ZIPs and reports under the ignored artifacts directory. Repeated runs replace these outputs and create new profiles. The public examples and documentation images remain unchanged. Do not distribute the entire working folder. Generated browser profiles contain machine-specific paths and identifiers. Exclude artifacts, logs, dependencies, local settings and build output from source distributions. Review all screenshots separately.

The build uses esbuild. The check script runs strict TypeScript on src. The lint script checks formatting with Prettier. Run the build before the tests. The 13 tests include an original v1 compatibility fixture and extension permission checks. The Chromium workflow also verifies exclusion settings, rejected imports, replay failures and blocked redirects.

### Scope

TracePack records one tab at a time. Switching tabs does not stop recording. Stop capture explicitly. A capture is limited to 2,000 events and eight screenshots. Time is checked on incoming events with a 24-hour ceiling. The recorder observes the top document after injection. Reload capture starts again at page completion on the same origin. Some early or rapid events can be missed. Resource Timing coverage varies by origin. Zero status means unavailable. Inputs, links, navigation and non-button interactions require manual reproduction. The runner clicks native buttons by document order. Site changes can invalidate that mapping. Live replay is limited to trusted local HTTP fixtures on 127.0.0.1. Frames, shadow-tree controls and arbitrary application state are outside the replay contract. Use a dedicated browser profile. The automated Windows workflow passed in fresh headless profiles with Chromium 158 and Brave 159. This does not establish compatibility with every browser build or profile.

[Architecture and research](ARCHITECTURE.md) · [Package format](PACKAGE.md) · [Privacy](PRIVACY.md) · [Security](SECURITY.md) · [Contributing](CONTRIBUTING.md) · [Roadmap](ROADMAP.md) · [Changes](CHANGELOG.md) · [MIT](LICENSE)

[Gallery](docs/gallery.png) · [Privacy preview](docs/privacy.png) · [Mobile layout](docs/mobile.png)

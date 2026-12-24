# Contributing

Start with the [Windows setup](README.md) and read [SECURITY.md](SECURITY.md) before reporting a vulnerability or running installation scripts. For ordinary bugs, describe the browser version, reproduction steps and expected and actual behavior using synthetic data.

Keep changes focused. Add regression tests for altered behavior, especially privacy filtering and malformed archives. Discuss format changes before implementation. Run these commands from the project root after setup.

```powershell
npm.cmd run check
npm.cmd run lint
npm.cmd run build
npm.cmd test
npm.cmd run e2e
```

The build generates the files that the tests import. The browser tests need a supported Chromium executable and free port 4188. Include test results and any skipped checks with your change. Review screenshot contents and use only synthetic recordings. Keep local profiles, private captures, audit logs, dependencies and build output out of contributions.

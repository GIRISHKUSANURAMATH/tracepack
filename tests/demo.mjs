import { createServer } from "node:http";
import { serve } from "../server.mjs";
import { browser } from "./browser.mjs";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";
import { execFile, execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { pack, unpack, report } from "../dist/package.mjs";
mkdirSync("artifacts", { recursive: true });
const server = serve(4188);
const url = "http://127.0.0.1:4188";
let b;
try {
  b = await browser();
  const { ctx, page, action, base } = b;
  const popup = await ctx.newPage();
  await popup.goto(base + "/popup.html");
  await page.goto(url + "/demo");
  await action();
  await page.waitForTimeout(450);
  async function press(id, expected) {
    await popup.evaluate((id) => document.getElementById(id).click(), id);
    try {
      await popup.waitForFunction(
        (text) => document.body.innerText.includes(text),
        expected,
      );
    } catch (e) {
      console.log(await popup.locator("body").innerText());
      throw e;
    }
  }
  await press("toggle", "Recording");
  await page.locator("input").fill("fixture_hidden");
  await page.keyboard.press("Tab");
  await page.locator("button").first().click();
  await page.waitForSelector("text=Discount unavailable");
  await page.waitForTimeout(350);
  await page.locator("button").last().click();
  await page.waitForTimeout(600);
  await press("shot", "Screenshot saved");
  await press("toggle", "Ready to capture");
  console.log("Capture stopped");
  const dash = await ctx.newPage();
  dash.on("pageerror", (e) => console.error(e.message));
  await dash.goto(base + "/index.html");
  const nav = (p, name) =>
    p.locator("nav").getByText(name, { exact: true }).click();
  await dash.waitForSelector(".stream time");
  await dash.screenshot({ path: "artifacts/overview.png", fullPage: true });
  await nav(dash, "Screenshots");
  await dash.waitForSelector("img");
  await dash.screenshot({ path: "artifacts/gallery.png" });
  await nav(dash, "Privacy");
  await dash.screenshot({ path: "artifacts/privacy.png" });
  const download = dash.waitForEvent("download");
  await dash.getByText("Export ZIP").click();
  const file = "artifacts/demo.zip";
  await (await download).saveAs(file);
  const bytes = readFileSync(file);
  assert(!bytes.includes("fixture_hidden"));
  assert(!bytes.includes("data:image"));
  assert.deepEqual(pack(unpack(bytes)), new Uint8Array(bytes));
  const s = unpack(bytes),
    r = report(s);
  console.log(r);
  assert.equal(r.passwordEdits, 1);
  for (const count of Object.values(r.counts)) assert(count > 0);
  assert(s.events.some((e) => e.status === 503));
  assert(s.events.some((e) => e.label === "Uncaught error"));
  assert(s.events.some((e) => e.label === "Console error"));
  // Exercise an actual category exclusion independently of the default download.
  await dash.getByLabel("Screenshot", { exact: true }).check();
  const filtered = dash.waitForEvent("download");
  await dash.getByText("Export ZIP").click();
  await (await filtered).saveAs("artifacts/filtered.zip");
  const safe = unpack(readFileSync("artifacts/filtered.zip"));
  assert(!safe.events.some((e) => e.boxes || e.kind === "Screenshot"));
  assert.equal(safe.events.length, s.events.length - 1);
  await dash.getByLabel("Screenshot", { exact: true }).uncheck();
  const standalone = await ctx.newPage();
  await standalone.goto(url);
  await standalone.locator("input[type=file]").setInputFiles(file);
  await standalone.waitForSelector("text=ZIP verified and imported");
  await standalone
    .locator("input[type=file]")
    .setInputFiles("artifacts/filtered.zip");
  await standalone.waitForSelector("text=Session ID conflict");
  const corrupted = Buffer.from(bytes);
  corrupted[corrupted.length - 1] ^= 1;
  await standalone.locator("input[type=file]").setInputFiles({
    name: "corrupted.zip",
    mimeType: "application/zip",
    buffer: corrupted,
  });
  await standalone.waitForSelector("text=Import failed");
  assert.equal(await standalone.locator("select option").count(), 1);
  console.log(
    "Screenshot exclusion, duplicate protection and damaged ZIP checks passed",
  );
  for (const name of ["Timeline", "DOM", "Network", "Console"]) {
    await nav(standalone, name);
    await standalone.waitForSelector(".stream time");
  }
  await standalone.getByPlaceholder("Filter events").fill("Uncaught");
  assert.equal(await standalone.locator(".stream time").count(), 1);
  await nav(standalone, "Screenshots");
  await standalone.waitForSelector(".gallery svg");
  await nav(standalone, "Replay");
  await standalone.getByText("Next", { exact: true }).click();
  await standalone.getByText("Previous", { exact: true }).click();
  await nav(standalone, "Overview");
  await standalone.setViewportSize({ width: 390, height: 844 });
  assert(
    await standalone.evaluate(() => document.body.scrollWidth <= innerWidth),
  );
  await standalone.screenshot({ path: "artifacts/mobile.png", fullPage: true });
  console.log(
    "Standalone import, filters, playback controls and mobile width OK",
  );
  for (const cmd of ["inspect", "validate", "info", "report"]) {
    const out = JSON.parse(
      execFileSync(process.execPath, ["dist/cli.mjs", cmd, file]),
    );
    if (cmd === "report")
      writeFileSync("artifacts/report.json", JSON.stringify(out, null, 2));
  }
  const { stdout } = await promisify(execFile)(process.execPath, [
    "dist/cli.mjs",
    "replay",
    file,
    url + "/demo",
  ]);
  console.log(stdout);
  assert(JSON.parse(stdout).matched);
  writeFileSync("artifacts/replay.json", stdout);
  const bad = "artifacts/missing-button.zip";
  writeFileSync(
    bad,
    pack({ ...s, events: [{ t: 0, kind: "Click", label: "Button", n: 42 }] }),
  );
  await assert.rejects(
    promisify(execFile)(process.execPath, [
      "dist/cli.mjs",
      "replay",
      bad,
      url + "/demo",
    ]),
    (e) => e.code === 2 && JSON.parse(e.stdout).log[0].result === "failed",
  );
  console.log("Missing button correctly reported as failed");
  let followed = false;
  const redirect = createServer((req, res) => {
    if (req.url === "/start") res.writeHead(302, { Location: "/finish" }).end();
    else {
      followed = true;
      res.end("unexpected");
    }
  }).listen(0, "127.0.0.1");
  await new Promise((ok) => redirect.once("listening", ok));
  try {
    await assert.rejects(
      promisify(execFile)(process.execPath, [
        "dist/cli.mjs",
        "replay",
        file,
        "http://127.0.0.1:" + redirect.address().port + "/start",
      ]),
      (e) => e.code === 1 && e.stderr.includes("Could not open"),
    );
    assert.equal(followed, false);
    console.log("Redirect check passed");
  } finally {
    redirect.close();
  }
} finally {
  await b?.ctx.close();
  server.close();
}

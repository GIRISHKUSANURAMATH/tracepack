import { chromium } from "playwright";
import { resolve } from "node:path";
export async function browser() {
  const ext = resolve("dist/extension");
  const ctx = await chromium.launchPersistentContext(
    resolve("artifacts/profile-" + Date.now()),
    {
      executablePath: process.env.TRACE_BROWSER,
      channel: "chromium",
      headless: true,
      args: [
        "--enable-unsafe-extension-debugging",
        "--disable-extensions-except=" + ext,
        "--load-extension=" + ext,
      ],
      viewport: { width: 1440, height: 960 },
    },
  );
  ctx.setDefaultTimeout(6000);
  const worker =
    ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent("serviceworker"));
  const base =
    new URL(worker.url()).origin === "null"
      ? worker.url().split("/worker.js")[0]
      : new URL(worker.url()).origin;
  const page = ctx.pages()[0];
  async function action() {
    await page.bringToFront();
    const browserSession = await ctx.browser().newBrowserCDPSession();
    const { targetInfos } = await browserSession.send("Target.getTargets", {
      filter: [{ type: "tab" }],
    });

    await browserSession.send("Extensions.triggerAction", {
      id: base.split("://")[1],
      targetId: targetInfos.find((t) => t.url === page.url()).targetId,
    });
  }
  return { ctx, worker, page, base, action };
}

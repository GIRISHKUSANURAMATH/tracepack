import { chromium } from "playwright";
import type { Session } from "./privacy";
export function target(url: string) {
  let site: URL;
  try {
    site = new URL(url);
  } catch {
    throw Error("Invalid local replay URL");
  }
  if (
    site.protocol !== "http:" ||
    site.hostname !== "127.0.0.1" ||
    site.username ||
    site.password ||
    site.search ||
    site.hash
  )
    throw Error(
      "Use a disposable http://127.0.0.1 test page without credentials, query or fragment",
    );
  return site;
}
export async function replay(
  s: Session,
  url: string,
  step?: (n: number) => Promise<void>,
) {
  const site = target(url);
  const browser = await chromium.launch({
    channel: "chromium",
    executablePath: process.env.TRACE_BROWSER,
  });
  try {
    const context = await browser.newContext({
      serviceWorkers: "block",
      acceptDownloads: false,
    });
    await context.route("**/*", async (route) => {
      const request = route.request();
      const dest = new URL(request.url());
      if (
        dest.origin !== site.origin ||
        dest.username ||
        dest.password ||
        request.method() !== "GET"
      )
        return route.abort();
      try {
        const response = await route.fetch({ maxRedirects: 0, timeout: 8000 });
        try {
          if (response.status() >= 300 && response.status() < 400)
            await route.abort();
          else await route.fulfill({ response });
        } finally {
          await response.dispose();
        }
      } catch {
        await route.abort().catch(() => {});
      }
    });
    await context.routeWebSocket("**/*", (ws) => ws.close());
    const p = await context.newPage();
    const observed: string[] = [];
    p.on("console", (m) => {
      if (
        m.type() === "error" &&
        m.text().indexOf("Failed to load resource") !== 0
      )
        observed.push("Console error");
    });
    p.on("pageerror", () => observed.push("Uncaught error"));
    p.on("response", (r) => {
      if (["fetch", "xhr"].includes(r.request().resourceType()))
        observed.push("HTTP " + r.status());
    });
    const initial = await p
      .goto(site.href, { timeout: 10000 })
      .catch(() => null);
    if (!initial?.ok())
      throw Error(
        "Could not open the local fixture. Check the server and use a direct, successful URL.",
      );
    const log = [];
    for (const e of s.events) {
      if (e.kind !== "Click" && e.kind !== "Input") continue;
      if (e.kind !== "Click" || e.label !== "Button" || e.n === undefined) {
        log.push({ step: e.label, result: "manual" });
        continue;
      }
      if (step) await step(e.n + 1);
      try {
        await p.locator("xpath=//button").nth(e.n).click({ timeout: 2000 });
        log.push({ button: e.n + 1, result: "clicked" });
      } catch {
        log.push({ button: e.n + 1, result: "failed" });
        break;
      }
    }
    await p.waitForTimeout(500);
    const expected = s.events.flatMap((e) =>
      e.kind === "Console"
        ? [e.label]
        : e.kind === "Network" &&
            ["fetch", "xmlhttprequest"].includes(e.label) &&
            e.status
          ? ["HTTP " + e.status]
          : [],
    );
    const missing = expected.slice();
    for (const o of observed) {
      const i = missing.indexOf(o);
      if (i >= 0) missing.splice(i, 1);
    }
    return {
      log,
      expected,
      observed,
      missing,
      matched:
        expected.length > 0 &&
        log.some((x) => x.result === "clicked") &&
        !missing.length &&
        observed.length === expected.length &&
        !log.some((x) => x.result === "failed"),
      manual: log.filter((x) => x.result === "manual").length,
    };
  } finally {
    await browser.close();
  }
}

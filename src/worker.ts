import { event, type Local } from "./privacy";
import { read, save } from "./storage";
const active = async () => (await chrome.storage.session.get("active")).active;
async function inject(tabId: number) {
  const target = { tabId };
  const [probe] = await chrome.scripting.executeScript({
    target,
    func: () =>
      typeof (globalThis as { tpStop?: unknown }).tpStop === "function",
  });
  if (probe.result) return;
  await chrome.scripting.executeScript({ target, files: ["observe.js"] });
  await chrome.scripting.executeScript({
    target,
    world: "MAIN",
    files: ["console.js"],
  });
}
async function stop(tabId: number) {
  await chrome.storage.session.remove("active");
  await chrome.action.setBadgeText({ text: "" });
  await chrome.scripting
    .executeScript({
      target: { tabId },
      func: () => (globalThis as { tpStop?: () => void }).tpStop?.(),
    })
    .catch(() => {});
}
async function handle(m: Message, s: Sender) {
  const a = await active();
  if (m.op !== "event" && s.url !== chrome.runtime.getURL("popup.html"))
    throw Error("Use the extension popup");
  if (!["status", "start", "stop", "event", "shot"].includes(m.op))
    throw Error("Unknown capture action");
  if (m.op === "status") return { active: a?.tab };
  if (m.op === "start" && m.tab && !a) {
    const tab = await chrome.tabs.get(m.tab);
    if (!tab.active || !tab.url?.match(/^https?:/))
      throw Error("Open an HTTP(S) page first");
    const data: Local = {
      version: 1,
      id: crypto.randomUUID(),
      start: Date.now(),
      events: [],
    };
    await save(data);
    await chrome.storage.session.set({
      active: { id: data.id, tab: m.tab, origin: new URL(tab.url).origin },
    });
    try {
      await inject(m.tab);
      await chrome.action.setBadgeText({ text: "REC" });
    } catch {
      await stop(m.tab);
      throw Error("Cannot record this page");
    }
    return { active: m.tab };
  }
  if (!a) return {};
  if (m.op === "stop") {
    await stop(a.tab);
    return {};
  }
  if (
    m.op === "event" &&
    (s.frameId !== 0 ||
      s.tab?.id !== a.tab ||
      !s.url ||
      new URL(s.url).origin !== a.origin)
  )
    return {};
  const data = await read(a.id);
  if (
    !data ||
    data.events.length >= 2000 ||
    Date.now() - data.start > 86400000
  ) {
    await stop(a.tab);
    throw Error("Recording limit reached");
  }
  let payload = m.data;
  if (m.op === "shot") {
    const tab = await chrome.tabs.get(a.tab);
    if (
      !tab.active ||
      m.tab !== a.tab ||
      !tab.url ||
      new URL(tab.url).origin !== a.origin
    )
      throw Error("Return to the recording tab");
    if (Object.keys(data.photos ?? {}).length >= 8)
      throw Error("Eight frame limit");
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: a.tab },
      func: () => (globalThis as { tpBoxes?: () => number[][] }).tpBoxes?.(),
    });
    if (!result) throw Error("Recorder disconnected");
    const photo = await chrome.tabs.captureVisibleTab(tab.windowId, {
      format: "jpeg",
      quality: 60,
    });
    const after = await chrome.tabs.get(a.tab);
    if (
      !after.active ||
      after.windowId !== tab.windowId ||
      after.url !== tab.url
    )
      throw Error("Page changed during screenshot. Try again.");
    (data.photos ??= {})[data.events.length] = photo;
    payload = { kind: "Screenshot", label: "Viewport", boxes: result };
  }
  const t = Math.max(data.events.at(-1)?.t ?? 0, Date.now() - data.start);
  data.events.push(event.parse({ ...(payload as object), t }));
  await save(data);
  if (data.events.length === 2000) {
    await stop(a.tab);
    return {};
  }
  return { active: a.tab };
}
let queue = Promise.resolve();
function schedule(task: () => Promise<void>) {
  queue = queue
    .then(task)
    .catch(() => console.warn("TracePack operation failed"));
}
chrome.runtime.onMessage.addListener((m, s, reply) => {
  schedule(async () => {
    try {
      reply(await handle(m, s));
    } catch (e) {
      reply({ error: e instanceof Error ? e.message : "Capture failed" });
    }
  });
  return true;
});
chrome.tabs.onRemoved.addListener((id) =>
  schedule(async () => {
    if ((await active())?.tab === id) await stop(id);
  }),
);
chrome.tabs.onUpdated.addListener((id, c) => {
  if (c.status === "complete")
    schedule(async () => {
      const a = await active();
      if (a?.tab !== id) return;
      try {
        const tab = await chrome.tabs.get(id);
        if (!tab.url || new URL(tab.url).origin !== a.origin)
          return await stop(id);
        await inject(id);
      } catch {
        await stop(id);
      }
    });
});

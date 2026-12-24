const button = (id: string) => document.getElementById(id) as HTMLButtonElement;
let running = false;
async function send(op: string) {
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    const r = await chrome.runtime.sendMessage({ op, tab: tab.id });
    if (r.error) throw Error(r.error);
    running = !!r.active;
    button("toggle").disabled = false;
    button("toggle").textContent = running ? "Stop capture" : "Start capture";
    button("shot").hidden = !running || r.active !== tab.id;
    button("state").textContent =
      op === "shot"
        ? "Screenshot saved locally"
        : running
          ? "Recording • tab " + r.active
          : "Ready to capture this tab";
  } catch (e) {
    button("state").textContent = String(e);
  }
}
button("toggle").onclick = () => send(running ? "stop" : "start");
button("shot").onclick = () => send("shot");
button("open").onclick = () =>
  chrome.tabs.create({ url: chrome.runtime.getURL("index.html") });
void send("status");

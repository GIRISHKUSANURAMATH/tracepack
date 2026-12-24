import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  Layers,
  Clock3,
  Terminal,
  Globe,
  Code2,
  Image,
  ShieldCheck,
  Package,
  Play,
  Settings,
  Download,
  Upload,
  RefreshCw,
  Trash2,
  ScanLine,
  ChevronRight,
  Lock,
} from "lucide-react";
import {
  pack,
  unpack,
  limit,
  describe,
  report,
  kinds,
  type Local,
  type Entry,
} from "./package";
import { list, remove, insert } from "./storage";
import "./dashboard.css";
const pages = [
  "Overview",
  "Sessions",
  "Timeline",
  "Console",
  "Network",
  "DOM",
  "Screenshots",
  "Privacy",
  "Packages",
  "Replay",
  "Settings",
];
const icons = [
  Activity,
  Layers,
  Clock3,
  Terminal,
  Globe,
  Code2,
  Image,
  ShieldCheck,
  Package,
  Play,
  Settings,
];
const colors = [
  "#9cabff",
  "#62dfbe",
  "#ffd38c",
  "#ff879b",
  "#78bcff",
  "#c2a0ff",
  "#e5abff",
];
const color = (e: Entry) => colors[kinds.indexOf(e.kind)];
const time = (ms: number) => (ms / 1000).toFixed(2) + " s";
const date = (s: Local) => new Date(s.start).toLocaleString();
function download(name: string, data: Uint8Array) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([new Uint8Array(data)]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function Chart({
  events,
  select,
}: {
  events: Entry[];
  select: (i: number) => void;
}) {
  const duration = events.at(-1)?.t || 1;
  return (
    <section>
      <div className="row">
        <h2>Activity map</h2>
        <small>Elapsed time · {time(duration)}</small>
      </div>
      {kinds
        .filter((k) => events.some((e) => e.kind === k))
        .map((k) => (
          <div className="lane" key={k}>
            {k}
            <div>
              {events.map(
                (e, i) =>
                  e.kind === k && (
                    <button
                      aria-label={describe(e) + " at " + time(e.t)}
                      title={describe(e) + " at " + time(e.t)}
                      key={i}
                      onClick={() => select(i)}
                      style={{
                        left: (98 * e.t) / duration + "%",
                        background: color(e),
                      }}
                    />
                  ),
              )}
            </div>
          </div>
        ))}
    </section>
  );
}
function Frame({ e, photo }: { e: Entry; photo?: string }) {
  return (
    <section>
      {photo ? (
        <img alt="Local screenshot" src={photo} />
      ) : (
        <svg viewBox="0 0 1000 1000" aria-label="Masked control layout">
          {e.boxes?.map(([x, y, width, height], i) => (
            <rect key={i} {...{ x, y, width, height }} fill="#63878d" rx="6" />
          ))}
        </svg>
      )}
      <p>
        {time(e.t)} ·{" "}
        {photo ? "Local pixels • excluded from ZIP" : "Masked layout"}
      </p>
    </section>
  );
}
function App() {
  const [all, setAll] = useState<Local[]>([]),
    [id, setId] = useState(""),
    [page, setPage] = useState("Overview"),
    [msg, setMsg] = useState("Loading…"),
    [filter, setFilter] = useState(""),
    [idx, setIdx] = useState(0),
    [playing, play] = useState(false);
  const [omit, setOmit] = useState<string[]>(() =>
    JSON.parse(localStorage.getItem("omit") || "[]"),
  );
  const input = useRef<HTMLInputElement>(null);
  async function refresh(note = "") {
    try {
      setAll((await list()).sort((a, b) => b.start - a.start));
      setMsg(note);
    } catch {
      setMsg("Local storage unavailable");
    }
  }
  useEffect(() => {
    void refresh();
  }, []);
  const s = all.find((x) => x.id === id) ?? all[0],
    events = s?.events ?? [],
    current = events[idx],
    r = s && report(s);
  function go(p: string, i = 0) {
    setPage(p);
    setFilter("");
    setIdx(i);
    play(false);
    setMsg("");
  }
  function pick(x: Local) {
    setId(x.id);
    go("Overview");
  }
  useEffect(() => {
    if (!playing) return;
    if (idx + 1 >= events.length) {
      play(false);
      return;
    }
    const handle = setTimeout(
      () => setIdx(idx + 1),
      Math.min(2000, Math.max(250, events[idx + 1].t - events[idx].t)),
    );
    return () => clearTimeout(handle);
  }, [playing, idx, events]);
  async function load(file: File) {
    try {
      if (file.size > limit) throw Error();
      const x = unpack(new Uint8Array(await file.arrayBuffer()));
      const existing = all.find((a) => a.id === x.id);
      if (existing) {
        if (
          existing.start === x.start &&
          JSON.stringify(existing.events) === JSON.stringify(x.events)
        ) {
          pick(existing);
          setMsg("ZIP verified • already stored");
          return;
        }
        setMsg("Session ID conflict • import in a separate profile");
        return;
      }
      await insert(x);
      pick(x);
      await refresh("ZIP verified and imported");
    } catch {
      setMsg(
        "Import failed • check package version, integrity and available storage",
      );
    }
  }
  function exportZip() {
    try {
      const data = pack(s, omit);
      unpack(data);
      download(s.id + ".zip", data);
      setMsg(
        "ZIP verified • " +
          data.length +
          " bytes • " +
          omit.length +
          " categories excluded",
      );
    } catch {
      setMsg("Export blocked • invalid or oversized session");
    }
  }
  const rows = events
    .map((e, i) => ({ e, i }))
    .filter(
      ({ e }) =>
        (!["Console", "Network", "DOM"].includes(page) || page === e.kind) &&
        (e.kind + " " + describe(e))
          .toLowerCase()
          .includes(filter.toLowerCase()),
    );
  const inspected = rows.find((x) => x.i === idx) ?? rows[0];
  const rules = (
    <section>
      <h2>Exclude from every export</h2>
      <p>
        Choose extra categories to remove. Changes apply to future ZIPs in this
        viewer.
      </p>
      {kinds.map((k) => (
        <label key={k}>
          <input
            type="checkbox"
            checked={omit.includes(k)}
            onChange={() => {
              const next = omit.includes(k)
                ? omit.filter((x) => x !== k)
                : [...omit, k];
              setOmit(next);
              localStorage.setItem("omit", JSON.stringify(next));
            }}
          />{" "}
          {k}
        </label>
      ))}
    </section>
  );
  const privacy = (
    <section>
      <h2>Export preview</h2>
      <p>{r?.privacy}</p>
      <b>
        {r?.passwordEdits} password changes masked ·{" "}
        {events.filter((e) => !omit.includes(e.kind)).length} of {events.length}{" "}
        events retained
      </b>
      <p>Removed categories · {omit.join(", ") || "None"}</p>
      <details>
        <summary>Inspect sanitized events</summary>
        <pre>
          {JSON.stringify(
            events.filter((x) => !omit.includes(x.kind)),
            null,
            2,
          )}
        </pre>
      </details>
    </section>
  );
  return (
    <div className="shell">
      <aside>
        <h1>
          <ScanLine />
          TracePack
        </h1>
        <nav>
          {pages.map((p, i) => {
            const Icon = icons[i];
            return (
              <button
                className={page === p ? "active" : ""}
                key={p}
                onClick={() => go(p)}
              >
                <Icon />
                {p}
              </button>
            );
          })}
        </nav>
        <footer>
          <Lock /> Local only · v0.1
        </footer>
      </aside>
      <main>
        <header>
          <div className="crumb">
            Workspace <ChevronRight /> <b>{page}</b>
          </div>
          <div className="actions">
            <button
              title="Refresh sessions"
              onClick={() => refresh("Sessions refreshed")}
            >
              <RefreshCw />
            </button>
            <button onClick={() => input.current?.click()}>
              <Upload />
              Import ZIP
            </button>
            <input
              hidden
              type="file"
              accept=".zip"
              ref={input}
              onChange={(a) => {
                const file = a.target.files?.[0];
                if (file) void load(file);
                a.target.value = "";
              }}
            />
            <button className="primary" disabled={!s} onClick={exportZip}>
              <Download />
              Export ZIP
            </button>
          </div>
        </header>
        <article>
          <div className="row">
            <div>
              <small>TRACEPACK / {page.toUpperCase()}</small>
              <h1>{page === "Overview" ? "Session overview" : page}</h1>
            </div>
            {s && (
              <select
                aria-label="Active session"
                value={s.id}
                onChange={(e) => {
                  setId(e.target.value);
                  go(page);
                }}
              >
                {all.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.id.slice(0, 8)} · {date(a)}
                  </option>
                ))}
              </select>
            )}
          </div>
          {msg && <p role="status">{msg}</p>}
          {page === "Settings" ? (
            rules
          ) : !s ? (
            <section className="empty">
              <ScanLine />
              <h2>Capture once. Reproduce anywhere.</h2>
              <p>
                {location.protocol === "chrome-extension:"
                  ? "Open an HTTP(S) test page, start capture from the toolbar and stop it when finished. Refresh here to review."
                  : "Import a TracePack ZIP or start a recording with the TracePack extension. This standalone viewer has its own local storage."}
              </p>
            </section>
          ) : (
            <>
              {page === "Sessions" &&
                all.map((x) => (
                  <section className="row" key={x.id}>
                    <button onClick={() => pick(x)}>
                      {x.id.slice(0, 8)} · {date(x)}
                    </button>
                    {x.events.length} events
                    <button
                      title="Delete session"
                      onClick={async () => {
                        if (
                          confirm(
                            "Delete this local session and its screenshots? Stop capture first.",
                          )
                        ) {
                          await remove(x.id);
                          await refresh();
                        }
                      }}
                    >
                      <Trash2 />
                    </button>
                  </section>
                ))}
              {page === "Overview" && (
                <>
                  <div className="stats">
                    {[
                      ["Events", events.length],
                      ["Duration", time(events.at(-1)?.t ?? 0)],
                      ["Console errors", r.counts.Console],
                      ["Requests", r.counts.Network],
                    ].map(([name, value], i) => (
                      <button
                        key={name}
                        onClick={() =>
                          go(["Timeline", "Replay", "Console", "Network"][i])
                        }
                      >
                        <span>{name}</span>
                        <strong
                          style={{
                            color: i === 2 && value ? colors[3] : undefined,
                          }}
                        >
                          {value}
                        </strong>
                      </button>
                    ))}
                  </div>
                  <Chart events={events} select={(i) => go("Timeline", i)} />
                </>
              )}
              {["Overview", "Timeline", "Console", "Network", "DOM"].includes(
                page,
              ) && (
                <div className="split">
                  <section>
                    <div className="row">
                      <h2>Event stream</h2>
                      <input
                        placeholder="Filter events"
                        aria-label="Filter events"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                      />
                    </div>
                    <div className="stream">
                      {rows.map(({ e, i }) => (
                        <button
                          key={i}
                          className={inspected?.i === i ? "selected" : ""}
                          onClick={() => setIdx(i)}
                        >
                          <time>{time(e.t)}</time>
                          <b style={{ color: color(e) }}>{e.kind}</b>
                          <span>{describe(e)}</span>
                        </button>
                      ))}
                    </div>
                    {!rows.length && <p>No matching events</p>}
                  </section>
                  <section>
                    <h2>Inspector</h2>
                    {inspected && (
                      <>
                        <small>EVENT {inspected.i + 1}</small>
                        <h3 style={{ color: color(inspected.e) }}>
                          {describe(inspected.e)}
                        </h3>
                        <pre>{JSON.stringify(inspected.e, null, 2)}</pre>
                        <button onClick={() => go("Replay", inspected.i)}>
                          <Play />
                          Review from here
                        </button>
                      </>
                    )}
                  </section>
                </div>
              )}
              {page === "Screenshots" && (
                <>
                  <p>
                    Raw images stay in this profile. ZIPs contain masked layouts
                    only.
                  </p>
                  <div className="gallery">
                    {events.map(
                      (e, i) =>
                        e.boxes && (
                          <Frame key={i} e={e} photo={s.photos?.[i]} />
                        ),
                    )}
                  </div>
                  {!r.counts.Screenshot && <p>No screenshots captured.</p>}
                </>
              )}
              {page === "Privacy" && (
                <>
                  {privacy}
                  {rules}
                </>
              )}
              {page === "Packages" && (
                <>
                  {privacy}
                  <section>
                    <h2>TracePack v1</h2>
                    <p>{s.id}</p>
                    <button
                      onClick={() =>
                        download(
                          "report.json",
                          new TextEncoder().encode(
                            JSON.stringify(
                              report({
                                ...s,
                                events: events.filter(
                                  (e) => !omit.includes(e.kind),
                                ),
                              }),
                              null,
                              2,
                            ),
                          ),
                        )
                      }
                    >
                      Download JSON report
                    </button>
                  </section>
                </>
              )}
              {page === "Replay" && (
                <>
                  <section>
                    <h2>Timeline playback</h2>
                    <p>
                      Review recorded evidence here. Live browser actions run
                      separately via Playwright.
                    </p>
                    {current && (
                      <>
                        <h3>
                          {idx + 1} / {events.length} · {time(current.t)} ·{" "}
                          {describe(current)}
                        </h3>
                        <input
                          aria-label="Replay position"
                          type="range"
                          min="0"
                          max={events.length - 1}
                          value={idx}
                          onChange={(e) => setIdx(+e.target.value)}
                        />
                        <div className="actions">
                          <button
                            disabled={!idx}
                            onClick={() => setIdx(idx - 1)}
                          >
                            Previous
                          </button>
                          <button
                            className="primary"
                            onClick={() => {
                              if (idx === events.length - 1) setIdx(0);
                              play(!playing);
                            }}
                          >
                            {playing ? "Pause" : "Play"}
                          </button>
                          <button
                            disabled={idx === events.length - 1}
                            onClick={() => setIdx(idx + 1)}
                          >
                            Next
                          </button>
                        </div>
                      </>
                    )}
                  </section>
                  <section>
                    <h2>Run on a disposable local test page</h2>
                    <p>
                      Review button order before executing. Inputs require
                      manual setup. Replace the demo URL for other fixtures.
                    </p>
                    <pre>
                      node dist/cli.mjs replay {s.id}.zip
                      http://127.0.0.1:4173/demo --step
                    </pre>
                  </section>
                </>
              )}
            </>
          )}
        </article>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

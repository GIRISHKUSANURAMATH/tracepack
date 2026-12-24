(() => {
  const scope = globalThis as typeof globalThis & {
    tpStop?: () => void;
    tpBoxes?: () => number[][];
  };
  scope.tpStop?.();
  const abort = new AbortController(),
    opts = { signal: abort.signal, capture: true };
  let last = location.href,
    sent = 0;
  function emit(kind: string, label: string, extra: object = {}) {
    if (sent++ >= 2000) {
      scope.tpStop?.();
      return;
    }
    void chrome.runtime
      .sendMessage({ op: "event", data: { kind, label, ...extra } })
      .then((r) => {
        if (!r.active) scope.tpStop?.();
      })
      .catch(() => scope.tpStop?.());
  }
  window.addEventListener(
    "click",
    (e) => {
      if (!e.isTrusted) return;
      const button =
        e.target instanceof Element ? e.target.closest("button") : null;
      if (button)
        emit("Click", "Button", {
          n: [...document.querySelectorAll("button")].indexOf(button),
        });
      else emit("Click", "Other");
    },
    opts,
  );
  window.addEventListener(
    "change",
    (e) => {
      if (e.isTrusted)
        emit(
          "Input",
          e.target instanceof HTMLInputElement && e.target.type === "password"
            ? "Password"
            : "Field",
        );
    },
    opts,
  );
  window.addEventListener(
    "tp:error",
    () => emit("Console", "Console error"),
    opts,
  );
  window.addEventListener(
    "tp:uncaught",
    () => {
      emit("Console", "Uncaught error");
    },
    opts,
  );
  window.addEventListener(
    "tp:rejected",
    () => emit("Console", "Rejected promise"),
    opts,
  );
  const perf = new PerformanceObserver((l) => {
    for (const item of l.getEntries() as PerformanceResourceTiming[]) {
      const type = item.initiatorType;
      emit(
        "Network",
        ["fetch", "xmlhttprequest", "script", "link", "img"].includes(type)
          ? type
          : "resource",
        { ms: Math.round(item.duration), status: item.responseStatus || 0 },
      );
    }
  });
  perf.observe({ entryTypes: ["resource"] });
  let changes = 0;
  const observer = new MutationObserver(
    (records) => (changes += records.length),
  );
  observer.observe(document, {
    subtree: true,
    childList: true,
    attributes: true,
    characterData: true,
  });
  const timer = setInterval(() => {
    if (location.href !== last) {
      last = location.href;
      emit("Navigation", "Route change");
    }
    if (changes) {
      emit("DOM", "Mutations", { n: changes });
      changes = 0;
    }
  }, 250);
  scope.tpBoxes = () =>
    Array.from(
      document.querySelectorAll("button,input,select,textarea,h1,h2,img,a"),
    )
      .slice(0, 60)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return [
          r.x / innerWidth,
          r.y / innerHeight,
          r.width / innerWidth,
          r.height / innerHeight,
        ].map((n) => Math.max(0, Math.min(1000, Math.round(n * 1000))));
      });
  scope.tpStop = () => {
    abort.abort();
    clearInterval(timer);
    observer.disconnect();
    perf.disconnect();
    window.dispatchEvent(new Event("tp:release"));
    delete scope.tpStop;
    delete scope.tpBoxes;
  };
  emit("Navigation", "Page loaded");
})();

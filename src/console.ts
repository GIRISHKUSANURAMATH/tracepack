(() => {
  window.dispatchEvent(new Event("tp:release"));
  const ac = new AbortController();
  window.addEventListener(
    "error",
    (e) => {
      if (e instanceof ErrorEvent)
        window.dispatchEvent(new Event("tp:uncaught"));
    },
    { signal: ac.signal },
  );
  window.addEventListener(
    "unhandledrejection",
    () => window.dispatchEvent(new Event("tp:rejected")),
    { signal: ac.signal },
  );
  const original = console.error;
  const proxy: typeof console.error = (...args) => {
    original.apply(console, args);
    window.dispatchEvent(new Event("tp:error"));
  };
  console.error = proxy;
  window.addEventListener(
    "tp:release",
    () => {
      ac.abort();
      if (console.error === proxy) console.error = original;
    },
    { once: true },
  );
})();

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

export function serve(port = 4173) {
  const files = {
    "/": "dist/extension/index.html",
    "/dashboard.js": "dist/extension/dashboard.js",
    "/dashboard.css": "dist/extension/dashboard.css",
    "/demo": "demo/index.html",
  };
  const server = createServer(async (req, res) => {
    const path = req.url.split("?")[0];
    if (req.headers.host !== "127.0.0.1:" + server.address().port) {
      res.writeHead(403).end();
      return;
    }
    if (path === "/discount") {
      res.writeHead(503).end("Demo failure");
      return;
    }
    if (!Object.hasOwn(files, path)) {
      res.writeHead(404).end();
      return;
    }
    try {
      const bytes = await readFile(files[path]);
      res
        .writeHead(200, {
          "Content-Type": path.endsWith(".js")
            ? "text/javascript"
            : path.endsWith(".css")
              ? "text/css"
              : "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Frame-Options": "DENY",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "no-referrer",
          "Content-Security-Policy":
            path === "/demo"
              ? "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'"
              : "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
        })
        .end(bytes);
    } catch {
      res.writeHead(500).end("Run npm run build first");
    }
  });
  return server.listen(port, "127.0.0.1");
}
if (import.meta.main)
  serve().on("listening", () =>
    console.log(
      "Viewer http://127.0.0.1:4173/ • Demo http://127.0.0.1:4173/demo",
    ),
  );

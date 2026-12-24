import { build } from "esbuild";
import { cpSync, mkdirSync } from "node:fs";
mkdirSync("dist/extension", { recursive: true });
cpSync("public", "dist/extension", { recursive: true });
await build({
  entryPoints: [
    "src/dashboard.tsx",
    "src/popup.ts",
    "src/worker.ts",
    "src/observe.ts",
    "src/console.ts",
  ],
  bundle: true,
  outdir: "dist/extension",
  target: "chrome120",
  minify: true,
  define: { "process.env.NODE_ENV": '"production"' },
});
await build({
  entryPoints: ["src/cli.ts", "src/package.ts", "src/replay.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  packages: "external",
  outdir: "dist",
  outExtension: { ".js": ".mjs" },
});

import { readFileSync, statSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { unpack, limit, report } from "./package";
import { replay } from "./replay";
async function main() {
  const [cmd, file, url, flag] = process.argv.slice(2);
  if (
    !file ||
    !["inspect", "validate", "info", "report", "replay"].includes(cmd)
  )
    throw Error(
      "Usage: node dist/cli.mjs inspect|validate|info|report|replay file.zip [http://127.0.0.1:4173/demo] [--step]",
    );
  if (
    cmd === "replay" &&
    (!url ||
      (flag !== undefined && flag !== "--step") ||
      process.argv.length > 6)
  )
    throw Error("Specify a local HTTP URL and optionally --step");
  const fileInfo = statSync(file);
  if (!fileInfo.isFile()) throw Error("Expected a regular ZIP file");
  if (fileInfo.size > limit) throw Error("File exceeds 2 MB");
  let s;
  try {
    s = unpack(readFileSync(file));
  } catch {
    throw Error(
      "Invalid v1 archive. Check for corruption or re-export from TracePack.",
    );
  }
  if (cmd === "replay") {
    const rl =
      flag === "--step"
        ? createInterface({ input: process.stdin, output: process.stderr })
        : null;
    try {
      const result = await replay(
        s,
        url,
        rl
          ? async (n) => {
              if (
                (await rl.question(
                  "Button " + n + " • Enter to run or q to quit ",
                )) !== ""
              )
                throw Error("Cancelled");
            }
          : undefined,
      );
      console.log(JSON.stringify(result, null, 2));
      if (!result.matched) process.exitCode = 2;
    } finally {
      rl?.close();
    }
  } else
    console.log(
      JSON.stringify(
        cmd === "inspect"
          ? s
          : cmd === "validate"
            ? { valid: true, version: 1 }
            : cmd === "info"
              ? { id: s.id, start: s.start, events: s.events.length }
              : report(s),
        null,
        2,
      ),
    );
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});

import { storedZip } from "./zip";
import { session, sanitize, report, type Local } from "./privacy";
export * from "./privacy";
export const limit = 2000000;
const encoder = new TextEncoder();
const strToU8 = (text: string) => encoder.encode(text);
const decoder = new TextDecoder("utf-8", { fatal: true });
// The first stored member is the sole input. Regenerate all other bytes before trusting the archive.
export function pack(local: Local, omit: string[] = []) {
  const s = sanitize(local, omit),
    r = report(s);
  const files: Record<string, Uint8Array> = {
    "session.json": strToU8(JSON.stringify(s)),
    "privacy.json": strToU8(JSON.stringify(r, null, 2)),
    "steps.txt": strToU8(
      [
        "Open the matching test page. Supply private values manually.",
        ...r.steps,
      ].join("\n"),
    ),
  };
  s.events.forEach((e, i) => {
    if (e.boxes)
      files["frames/" + i + ".svg"] = strToU8(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><rect width="100%" height="100%" fill="#121824"/>' +
          e.boxes
            .map(
              ([x, y, w, h]) =>
                '<rect x="' +
                x +
                '" y="' +
                y +
                '" width="' +
                w +
                '" height="' +
                h +
                '" rx="6" fill="#63878d"/>',
            )
            .join("") +
          "</svg>",
      );
  });
  const bytes = storedZip(files, limit);
  if (bytes.length > limit) throw Error("Package too large");
  return bytes;
}
export function unpack(bytes: Uint8Array) {
  if (bytes.length < 42 || bytes.length > limit)
    throw Error("Invalid package size");
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.length),
    size = v.getUint32(18, true);
  if (
    v.getUint32(0, true) !== 0x04034b50 ||
    v.getUint16(8, true) ||
    v.getUint16(26, true) !== 12 ||
    v.getUint16(28, true) !== 0 ||
    decoder.decode(bytes.subarray(30, 42)) !== "session.json" ||
    size !== v.getUint32(22, true) ||
    size > limit ||
    size + 42 > bytes.length
  )
    throw Error("Expected a TracePack v1 ZIP");
  const raw = JSON.parse(decoder.decode(bytes.subarray(42, 42 + size)));
  // Bound collection sizes before constructing detailed validation errors.
  if (
    !Array.isArray(raw?.events) ||
    raw.events.filter((e: { boxes?: unknown } | null) => e?.boxes !== undefined)
      .length > 8 ||
    raw.events.length > 2000 ||
    raw.events.some((e: unknown) => {
      if (!e || typeof e !== "object" || Array.isArray(e)) return true;
      if (!("boxes" in e)) return false;
      return (
        !Array.isArray(e.boxes) ||
        e.boxes.length > 60 ||
        e.boxes.some((b) => !Array.isArray(b) || b.length !== 4)
      );
    })
  )
    throw Error("Invalid event collection");
  const s = session.parse(raw);
  const expected = pack(s);
  if (
    bytes.length !== expected.length ||
    !bytes.every((x, i) => x === expected[i])
  )
    throw Error("Package damaged, altered or unsupported");
  return s;
}

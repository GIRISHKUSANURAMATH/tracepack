// Deliberately limited to the canonical v1 members, all stored without compression.
// This writer receives validated data and internal filenames, never an archive.
const encode = new TextEncoder();
function crc32(data: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
export function storedZip(files: Record<string, Uint8Array>, limit: number) {
  const entries = Object.entries(files).map(([path, data]) => {
    if (
      !/^(session\.json|privacy\.json|steps\.txt|frames\/[0-9]{1,4}\.svg)$/.test(
        path,
      )
    )
      throw Error("Invalid package member");
    return { name: encode.encode(path), data, crc: crc32(data), offset: 0 };
  });
  const size = entries.reduce(
    (n, e) => n + 76 + 2 * e.name.length + e.data.length,
    22,
  );
  if (entries.length > 11 || size > limit) throw Error("Package too large");
  const out = new Uint8Array(size),
    view = new DataView(out.buffer);
  let pos = 0;
  function u16(n: number) {
    view.setUint16(pos, n, true);
    pos += 2;
  }
  function u32(n: number) {
    view.setUint32(pos, n, true);
    pos += 4;
  }
  function bytes(b: Uint8Array) {
    out.set(b, pos);
    pos += b.length;
  }
  function header(e: (typeof entries)[number], central: boolean) {
    u32(central ? 0x02014b50 : 0x04034b50);
    if (central) u16(20);
    u16(20); // ZIP 2.0
    u16(0); // flags
    u16(0); // STORE
    u16(0);
    u16(0x2821); // 2000-01-01 00:00
    u32(e.crc);
    u32(e.data.length);
    u32(e.data.length);
    u16(e.name.length);
    u16(0);
    if (central) {
      u16(0);
      u16(0);
      u16(0);
      u32(0);
      u32(e.offset);
    }
    bytes(e.name);
  }
  for (const e of entries) {
    e.offset = pos;
    header(e, false);
    bytes(e.data);
  }
  const start = pos;
  for (const e of entries) header(e, true);
  const length = pos - start;
  u32(0x06054b50);
  u16(0);
  u16(0);
  u16(entries.length);
  u16(entries.length);
  u32(length);
  u32(start);
  u16(0);
  if (pos !== size) throw Error("ZIP size mismatch");
  return out;
}

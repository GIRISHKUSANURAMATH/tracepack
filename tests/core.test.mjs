import test from "node:test";
import assert from "node:assert/strict";
import { pack, unpack, report, limit } from "../dist/package.mjs";
import { target } from "../dist/replay.mjs";
const s = {
  version: 1,
  id: crypto.randomUUID(),
  start: 1234,
  events: [
    { kind: "Navigation", label: "Page loaded", t: 0 },
    { kind: "Input", label: "Password", t: 15 },
    { kind: "Screenshot", label: "Viewport", t: 99, boxes: [[1, 2, 3, 4]] },
  ],
};
test("canonical v1 round trip", () => assert.deepEqual(unpack(pack(s)), s));
test("discards local pixels and private top-level fields", () => {
  const data = pack({
    ...s,
    photos: { 2: "fixture_secret_74812" },
    cookie: "fixture_secret_74812",
    authorization: "fixture_secret_74812",
  });
  assert(!Buffer.from(data).includes("fixture_secret_74812"));
  assert.equal(report(unpack(data)).passwordEdits, 1);
});
test("export exclusions", () =>
  assert.equal(unpack(pack(s, ["Input", "Screenshot"])).events.length, 1));
test("event allowlist blocks arbitrary secrets", () => {
  for (const field of ["cookie", "value", "headers", "url", "message", "token"])
    assert.throws(() =>
      pack({ ...s, events: [{ ...s.events[1], [field]: "secret" }] }),
    );
});
test("rejects wrong version and time reversal", () => {
  assert.throws(() => pack({ ...s, version: 2 }));
  assert.throws(() => pack({ ...s, events: [...s.events].reverse() }));
});
test("rejects damaged header, payload and central directory", () => {
  const data = pack(s);
  for (const i of [0, 8, 18, 42, 100, data.length - 1]) {
    const copy = data.slice();
    copy[i] ^= 1;
    assert.throws(() => unpack(copy));
  }
});
test("rejects excess size and extra members", () => {
  assert.throws(() => unpack(new Uint8Array(limit + 1)));
  assert.throws(() => unpack(new Uint8Array([...pack(s), 0])));
});
test("loopback only", () => {
  assert.equal(target("http://127.0.0.1:4173/demo").port, "4173");
  for (const x of [
    "file:///x",
    "https://example.com",
    "http://user@127.0.0.1",
    "http://127.0.0.1.example.org",
  ])
    assert.throws(() => target(x));
});

test("prevent category confusion and out-of-range frames", () => {
  for (const bad of [
    { ...s.events[2], kind: "Input" },
    { ...s.events[2], boxes: [[1001, 0, 0, 0]] },
    { ...s.events[1], label: "Button" },
    { ...s.events[0], status: 200 },
  ])
    assert.throws(() => pack({ ...s, events: [bad] }));
});
test("reject replay URL secrets and fragments", () => {
  for (const path of ["/?token=fixture", "/#fixture"])
    assert.throws(() => target("http://127.0.0.1" + path));
});

test("original v1 capture remains byte-compatible", async () => {
  const { readFile } = await import("node:fs/promises");
  const data = new Uint8Array(await readFile("examples/demo.zip"));
  const capture = unpack(data);
  assert.deepEqual(pack(capture), data);
  assert.equal(report(capture).events, 11);
});
test("rejects changed member names, lengths and compression", () => {
  const bytes = pack(s);
  for (const i of [8, 22, 26, 28, 30]) {
    const bad = bytes.slice();
    bad[i] ^= 1;
    assert.throws(() => unpack(bad));
  }
});
test("only user-activated extension permissions", async () => {
  const { readFile } = await import("node:fs/promises");
  const m = JSON.parse(await readFile("dist/extension/manifest.json", "utf8"));
  assert.deepEqual(m.permissions.sort(), ["activeTab", "scripting", "storage"]);
  for (const k of [
    "host_permissions",
    "optional_host_permissions",
    "content_scripts",
    "externally_connectable",
  ])
    assert.equal(k in m, false);
});

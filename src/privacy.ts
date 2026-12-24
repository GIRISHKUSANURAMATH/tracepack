import { z } from "zod";
export const kinds = [
  "Navigation",
  "Click",
  "Input",
  "Console",
  "Network",
  "DOM",
  "Screenshot",
] as const;
const count = z.int().min(0).max(1e7);
const coordinate = z.int().min(0).max(1000);
const labels: Record<(typeof kinds)[number], string[]> = {
  Navigation: ["Page loaded", "Route change"],
  Click: ["Button", "Other"],
  Input: ["Password", "Field"],
  Console: ["Console error", "Uncaught error", "Rejected promise"],
  Network: ["fetch", "xmlhttprequest", "img", "script", "link", "resource"],
  DOM: ["Mutations"],
  Screenshot: ["Viewport"],
};
export const event = z
  .strictObject({
    t: z.int().min(0).max(86400000),
    kind: z.enum(kinds),
    label: z.enum([
      "Page loaded",
      "Route change",
      "Button",
      "Other",
      "Password",
      "Field",
      "Console error",
      "Uncaught error",
      "Rejected promise",
      "fetch",
      "xmlhttprequest",
      "img",
      "script",
      "link",
      "resource",
      "Mutations",
      "Viewport",
    ]),
    n: count.optional(),
    ms: count.optional(),
    status: z.int().min(0).max(599).optional(),
    boxes: z
      .array(z.tuple([coordinate, coordinate, coordinate, coordinate]))
      .max(60)
      .optional(),
  })
  .refine(
    (e) =>
      labels[e.kind].includes(e.label) &&
      (e.boxes !== undefined) === (e.kind === "Screenshot") &&
      (e.n !== undefined) === (e.kind === "DOM" || e.label === "Button") &&
      (e.kind === "Network" || (e.ms === undefined && e.status === undefined)),
    "Inconsistent event fields",
  );
export type Entry = z.infer<typeof event>;
export const session = z
  .strictObject({
    version: z.literal(1),
    id: z.uuidv4(),
    start: z.int().min(0).max(9e12),
    events: z.array(event).max(2000),
  })
  .refine(
    (s) =>
      s.events.every((e, i) => e.t >= (s.events[i - 1]?.t ?? 0)) &&
      s.events.filter((e) => e.boxes).length <= 8,
    "Invalid sequence or frame budget",
  );
export type Session = z.infer<typeof session>;
export type Local = Session & { photos?: Record<string, string> };
export function sanitize(s: Local, omit: string[] = []): Session {
  return session.parse({
    version: s.version,
    id: s.id,
    start: s.start,
    events: s.events.filter((e) => !omit.includes(e.kind)),
  });
}
export function describe(e: Entry) {
  return [
    e.label,
    e.n === undefined
      ? ""
      : e.label === "Button"
        ? "#" + (e.n + 1)
        : String(e.n),
    e.status ? "HTTP " + e.status : "",
    e.ms === undefined ? "" : e.ms + " ms",
  ]
    .filter(Boolean)
    .join(" · ");
}
export function report(s: Session) {
  return {
    session: s.id,
    started: new Date(s.start).toISOString(),
    events: s.events.length,
    counts: Object.fromEntries(
      kinds.map((k) => [k, s.events.filter((e) => e.kind === k).length]),
    ),
    passwordEdits: s.events.filter((e) => e.label === "Password").length,
    privacy:
      "No URLs, values, console text, headers, cookies or page pixels. Frames contain control geometry only.",
    steps: s.events
      .filter((e) => ["Click", "Input", "Navigation"].includes(e.kind))
      .map(describe),
  };
}

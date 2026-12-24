# TracePack ZIP v1

Only TracePack-generated canonical archives are accepted. Keep the original ZIP intact. Ordinary unzip tools can read it. Repacking or changing timestamps breaks validation.

1. session.json is the first stored member. It contains version 1, a random UUID v4 id, start in Unix milliseconds and ordered events. Each event has elapsed t in milliseconds, kind and a fixed label. Optional n represents a zero-based button ordinal or mutation count. Network entries may include ms and status. Frame boxes contain x, y, width and height in thousandths of the viewport.
2. privacy.json contains counts, disclosure policy and steps for the exported subset. steps.txt gives human-readable reproduction instructions.
3. frames/N.svg contains a masked layout for event index N. A maximum of 60 rectangles represents controls and selected elements. Raw screenshots are deliberately absent.

src/privacy.ts defines field order and constraints. src/package.ts calls the narrow ZIP STORE writer in src/zip.ts with fixed local date 2000-01-01 and UTF-8 JSON. The reader caps input at 2,000,000 bytes, parses the fixed first member at byte 42, validates its schema and regenerates the ZIP. Every byte including CRCs and directory entries must match. No extraction, arbitrary filenames, decompression or rendering of imported SVG markup is needed. CRC and canonical equality detect corruption but cannot establish provenance. Future versions should dispatch by version, use independent readers and keep v1 golden fixtures.

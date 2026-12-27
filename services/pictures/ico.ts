// An .ico holds the same icon in several sizes. Only one is ever shown, so
// only that one is kept.

const HEADER = 6;
const ENTRY = 16;
const MAX_ENTRIES = 64;

// `at` is where the entry is, `from` and `to` where its image is
type Entry = { at: number; size: number; depth: number; from: number; to: number };

const entriesOf = (ico: Buffer): Entry[] => {
  if (ico.length < HEADER) return [];
  const count = Math.min(ico.readUInt16LE(4), MAX_ENTRIES);
  return Array.from({ length: count }, (_, i) => HEADER + i * ENTRY)
    .filter((at) => at + ENTRY <= ico.length)
    .map((at) => {
      const from = ico.readUInt32LE(at + 12);
      return {
        at,
        // A side of 0 means 256
        size: ico[at] || 256,
        depth: ico.readUInt16LE(at + 6),
        from,
        to: from + ico.readUInt32LE(at + 8),
      };
    })
    .filter(({ from, to }) => to > from && to <= ico.length);
};

// The smallest that's large enough, or else the largest. As a PNG when that's
// what's inside, and otherwise as an .ico with nothing else in it.
export const bestOfIco = (bytes: Uint8Array, wanted: number): Buffer | null => {
  const ico = Buffer.from(bytes);
  const entries = entriesOf(ico).sort((a, b) => a.size - b.size || b.depth - a.depth);
  const largest = entries.at(-1)?.size;
  const best = entries.find((e) => e.size >= wanted || e.size === largest);
  if (!best) return null;

  const image = ico.subarray(best.from, best.to);
  if (image.length > 8 && image.readUInt32BE(0) === 0x89504e47) return Buffer.from(image);

  const alone = Buffer.concat([
    ico.subarray(0, HEADER),
    ico.subarray(best.at, best.at + ENTRY),
    image,
  ]);
  alone.writeUInt16LE(1, 4);
  alone.writeUInt32LE(HEADER + ENTRY, HEADER + 12);
  return alone;
};

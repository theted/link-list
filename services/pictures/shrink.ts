// Pictures are kept as small as they're shown, drawn anew: whatever else was
// in the file stays behind. Bun has the codecs built in.

import { bestOfIco } from "./ico";
import { typeOf } from "./type";

export type Picture = { type: string; bytes: Buffer };

type Pipeline = {
  metadata: () => Promise<{ width: number; height: number }>;
  resize: (width: number, height: number, options: object) => Pipeline;
  webp: (options: object) => Pipeline;
  bytes: () => Promise<Uint8Array>;
};
type Bun = { Image?: new (input: Uint8Array, options: { maxPixels: number }) => Pipeline };

// Missing in Node, where the tests run
const { Image } = (globalThis as { Bun?: Bun }).Bun ?? {};

// 4 bytes each while a picture is being shrunk, on a server with little memory
const MAX_PIXELS = 9_000_000;
// What's kept when it can't be shrunk
const MAX_AS_IS = 200_000;

// One at a time, for the same reason
let queue: Promise<unknown> = Promise.resolve();
const inTurn = <T>(work: () => Promise<T>) => {
  const mine = queue.then(work);
  queue = mine.catch(() => {});
  return mine;
};

type Size = { max: number; min: number; webp: object };

const shrink = async (bytes: Uint8Array, type: string, { max, min, webp }: Size): Promise<Picture | null> => {
  if (!Image) return bytes.length <= MAX_AS_IS ? { type, bytes: Buffer.from(bytes) } : null;
  try {
    const { width, height } = await new Image(bytes, { maxPixels: MAX_PIXELS }).metadata();
    // Counting pixels, spacers and the like
    if (Math.min(width, height) < min) return null;
    const small = await inTurn(() =>
      new Image(bytes, { maxPixels: MAX_PIXELS })
        .resize(max, max, { fit: "inside", withoutEnlargement: true })
        .webp(webp)
        .bytes()
    );
    return { type: "image/webp", bytes: Buffer.from(small) };
  } catch {
    return null;
  }
};

const isRaster = (type: string | null): type is string =>
  type !== null && type !== "image/x-icon" && type !== "image/svg+xml";

// Shown at 18 pixels, on screens with up to three to the pixel
const ICON: Size = { max: 64, min: 8, webp: { lossless: true } };

export const tidyIcon = async (bytes: Uint8Array): Promise<Picture | null> => {
  const type = typeOf(bytes);
  if (type === "image/x-icon") {
    const best = bestOfIco(bytes, 48);
    if (!best) return null;
    if (isRaster(typeOf(best))) return shrink(best, typeOf(best)!, ICON);
    return best.length <= MAX_AS_IS ? { type, bytes: best } : null;
  }
  // Drawn by the browser as it is; routes/pictures.ts keeps it from doing more
  if (type === "image/svg+xml") return { type, bytes: Buffer.from(bytes) };
  return isRaster(type) ? shrink(bytes, type, ICON) : null;
};

const COVER: Size = { max: 640, min: 120, webp: { quality: 72 } };

export const tidyCover = async (bytes: Uint8Array) => {
  const type = typeOf(bytes);
  return isRaster(type) ? shrink(bytes, type, COVER) : null;
};

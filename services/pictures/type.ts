// What a file is, going by its bytes: servers mislabel pictures, and what's
// kept here is sent on under the type it's found to be

const starts = (bytes: Uint8Array, signature: string, at = 0) =>
  bytes.length >= at + signature.length &&
  [...signature].every((char, i) => bytes[at + i] === char.charCodeAt(0));

const RASTER: [string, (bytes: Uint8Array) => boolean][] = [
  ["image/png", (b) => starts(b, "\x89PNG\r\n\x1a\n")],
  ["image/jpeg", (b) => starts(b, "\xff\xd8\xff")],
  ["image/gif", (b) => starts(b, "GIF87a") || starts(b, "GIF89a")],
  ["image/webp", (b) => starts(b, "RIFF") && starts(b, "WEBP", 8)],
  ["image/bmp", (b) => starts(b, "BM")],
];

// More than this is a drawing, not an icon
const MAX_SVG = 100_000;

// Only what may stand before the root element: a declaration, comments and a
// doctype. One that defines entities isn't an icon anyone needs.
const isSvg = (bytes: Uint8Array) => {
  if (bytes.length > MAX_SVG) return false;
  let text = new TextDecoder().decode(bytes).trimStart();
  for (let i = 0; i < 20; i++) {
    const end = text.startsWith("<!--") ? "-->" : /^<(\?|!doctype\s+svg\b)/i.test(text) ? ">" : null;
    if (!end) return /^<svg[\s>]/i.test(text);
    const at = text.indexOf(end);
    if (at < 0 || /<!ENTITY/i.test(text.slice(0, at))) return false;
    text = text.slice(at + end.length).trimStart();
  }
  return false;
};

export const typeOf = (bytes: Uint8Array) => {
  const raster = RASTER.find(([, is]) => is(bytes));
  if (raster) return raster[0];
  if (starts(bytes, "\0\0\x01\0")) return "image/x-icon";
  return isSvg(bytes) ? "image/svg+xml" : null;
};

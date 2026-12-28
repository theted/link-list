// Small pictures for the tests, made here rather than kept as files

import { deflateSync } from "node:zlib";

const crcOf = (bytes: Uint8Array) => {
  let crc = ~0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc >>> 0;
};

const chunk = (name: string, data: Buffer) => {
  const body = Buffer.concat([Buffer.from(name), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crcOf(body), body.length + 4);
  return out;
};

// One colour all over
export const png = (width: number, height: number, [r, g, b] = [35, 74, 254]) => {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2], 8); // 8 bits, RGB
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, Buffer.from([r, g, b]))]);
  return Buffer.concat([
    Buffer.from("\x89PNG\r\n\x1a\n", "latin1"),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.concat(Array(height).fill(row)))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
};

export const ico = (images: { size: number; depth?: number; data: Buffer }[]) => {
  const index = Buffer.alloc(6 + images.length * 16);
  index.writeUInt16LE(1, 2);
  index.writeUInt16LE(images.length, 4);
  let offset = index.length;
  for (const [i, { size, depth = 32, data }] of images.entries()) {
    const at = 6 + i * 16;
    index.set([size % 256, size % 256], at);
    index.writeUInt16LE(depth, at + 6);
    index.writeUInt32LE(data.length, at + 8);
    index.writeUInt32LE(offset, at + 12);
    offset += data.length;
  }
  return Buffer.concat([index, ...images.map((i) => i.data)]);
};

export const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><path d="M0 0h8v8z"/></svg>`;

import { describe, expect, it } from "vitest";
import { bestOfIco } from "./ico";
import { ico, png, SVG } from "./samples";
import { typeOf } from "./type";

const bytes = (text: string) => Buffer.from(text, "latin1");

describe("typeOf", () => {
  it("knows pictures by their bytes", () => {
    expect(typeOf(png(1, 1))).toBe("image/png");
    expect(typeOf(bytes("\xff\xd8\xff\xe0"))).toBe("image/jpeg");
    expect(typeOf(bytes("GIF89a…"))).toBe("image/gif");
    expect(typeOf(bytes("RIFF\0\0\0\0WEBPVP8 "))).toBe("image/webp");
    expect(typeOf(ico([]))).toBe("image/x-icon");
  });

  it("finds an SVG behind its preamble", () => {
    const preamble = `\ufeff<?xml version="1.0"?>\n<!-- made by hand -->\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "x">\n`;
    expect(typeOf(Buffer.from(SVG))).toBe("image/svg+xml");
    expect(typeOf(Buffer.from(preamble + SVG))).toBe("image/svg+xml");
  });

  it("takes nothing else for a picture", () => {
    for (const other of [
      "",
      "<!doctype html><svg></svg>",
      "<html><svg></svg></html>",
      "<svgx>",
      `{"svg": 1}`,
      `<!DOCTYPE svg [<!ENTITY a "aaaa">]><svg>&a;</svg>`,
      "<!-- never closed",
      SVG + " ".repeat(100_000),
    ]) {
      expect(typeOf(Buffer.from(other)), other.slice(0, 40)).toBeNull();
    }
  });
});

describe("bestOfIco", () => {
  const image = (size: number) => ({ size, data: Buffer.from(`image of ${size}`) });
  const sizeOf = (icon: Buffer | null) => icon && (icon[6] || 256);

  it("keeps the smallest that's large enough, or the largest", () => {
    const file = ico([16, 32, 48, 256].map(image));
    expect(sizeOf(bestOfIco(file, 48))).toBe(48);
    expect(sizeOf(bestOfIco(file, 64))).toBe(256);
    expect(sizeOf(bestOfIco(ico([32, 16].map(image)), 48))).toBe(32);
  });

  it("leaves an .ico with only that one in it", () => {
    const alone = bestOfIco(ico([16, 48].map(image)), 48)!;
    expect(alone.equals(ico([image(48)]))).toBe(true);
  });

  it("prefers more colours at the same size", () => {
    const file = ico([
      { size: 32, depth: 4, data: Buffer.from("few") },
      { size: 32, depth: 32, data: Buffer.from("many") },
    ]);
    expect(bestOfIco(file, 32)!.subarray(-4).toString()).toBe("many");
    expect(bestOfIco(file, 48)!.subarray(-4).toString()).toBe("many");
  });

  it("takes a PNG out of it", () => {
    const inside = png(64, 64);
    expect(bestOfIco(ico([image(16), { size: 64, data: inside }]), 48)!.equals(inside)).toBe(true);
  });

  it("isn't led outside the file", () => {
    const file = ico([image(32)]);
    file.writeUInt32LE(0xffffffff, 6 + 8);
    expect(bestOfIco(file, 32)).toBeNull();
    expect(bestOfIco(Buffer.from([0, 0, 1, 0, 255, 255]), 32)).toBeNull();
    expect(bestOfIco(Buffer.from([0, 0, 1]), 32)).toBeNull();
  });
});

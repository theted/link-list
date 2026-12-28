// Needs Bun, which has the codecs; npm test runs in Node and skips it:
//   bunx --bun vitest run services/pictures
import { describe, expect, it } from "vitest";
import { ico, png } from "./samples";
import { tidyCover, tidyIcon } from "./shrink";
import { typeOf } from "./type";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { Bun } = globalThis as any;

const sizeOf = async (bytes: Uint8Array) => {
  const { width, height } = await new Bun.Image(bytes).metadata();
  return [width, height];
};

describe.skipIf(!Bun?.Image)("shrinking pictures", () => {
  it("draws them anew, no larger than they're shown", async () => {
    const icon = await tidyIcon(png(512, 512));
    expect(icon?.type).toBe("image/webp");
    expect(typeOf(icon!.bytes)).toBe("image/webp");
    expect(await sizeOf(icon!.bytes)).toEqual([64, 64]);

    const cover = await tidyCover(png(1280, 640));
    expect(await sizeOf(cover!.bytes)).toEqual([640, 320]);
  });

  it("doesn't blow up small ones", async () => {
    expect(await sizeOf((await tidyIcon(png(16, 16)))!.bytes)).toEqual([16, 16]);
  });

  it("leaves what came after the picture behind", async () => {
    const icon = await tidyIcon(Buffer.concat([png(32, 32), Buffer.from("<script>")]));
    expect(icon!.bytes.includes("<script>")).toBe(false);
  });

  it("shrinks a PNG inside an .ico", async () => {
    const icon = await tidyIcon(ico([{ size: 256, data: png(256, 256) }]));
    expect(await sizeOf(icon!.bytes)).toEqual([64, 64]);
  });

  it("refuses counting pixels, banners, broken files and giants", async () => {
    expect(await tidyIcon(png(1, 1))).toBeNull();
    expect(await tidyCover(png(100, 100))).toBeNull();
    expect(await tidyCover(png(600, 40))).toBeNull();
    expect(await tidyCover(png(300, 300).subarray(0, 60))).toBeNull();

    const giant = png(200, 200);
    giant.writeUInt32BE(40_000, 16);
    giant.writeUInt32BE(40_000, 20);
    expect(await tidyCover(giant)).toBeNull();
  });
});

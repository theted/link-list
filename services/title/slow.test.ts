import { describe, expect, it } from "vitest";
import { titleFromHtml } from "./html";
import { readHead } from "./page";

// Whatever a saved page sends, reading its title has to stay cheap: the
// server has one thread, and everyone's requests wait for it
describe("pages built to be slow", () => {
  const url = new URL("https://example.com/post/1");
  const SIZE = 2_000_000;
  const cases: Record<string, string> = {
    "title tags that never close": "<title>".repeat(SIZE / 7),
    "meta tags that never close": "<meta ".repeat(SIZE / 6),
    "one endless attribute name": `<meta ${"a".repeat(SIZE)}>`,
    "attributes without values": `<meta ${"a ".repeat(SIZE / 2)}>`,
    "a run of separators": `<meta property="og:title" content="abc"><title>abc${"-".repeat(SIZE)}x</title>`,
    "thousands of titles": "<title>x</title>".repeat(SIZE / 16),
    "a title of blanks": `<title>${" ".repeat(SIZE)}x</title>`,
  };

  for (const [name, html] of Object.entries(cases)) {
    it(name, () => {
      const start = performance.now();
      titleFromHtml(html, url);
      expect(performance.now() - start).toBeLessThan(1000);
    });
  }
});

describe("pages sent to be slow", () => {
  const big = new Uint8Array(1_900_000).fill(120);
  const one = new Uint8Array([120]);

  it("a large page followed by a stream of tiny chunks", async () => {
    let sent = 0;
    const body = (async function* () {
      yield big;
      for (; sent < 200_000; sent++) yield one;
    })();
    const start = performance.now();
    const head = await readHead(body, start + 6000);
    expect(performance.now() - start).toBeLessThan(1000);
    expect(sent).toBeLessThan(20_001);
    expect(head!.bytes.length).toBeGreaterThan(big.length);
  });

  it("stops at the deadline without waiting for a timer to run", async () => {
    let sent = 0;
    // Never gives the event loop a turn, so no timer can fire
    const body = (async function* () {
      for (; ; sent++) {
        const busy = performance.now() + 1;
        while (performance.now() < busy);
        yield one;
      }
    })();
    const start = performance.now();
    expect(await readHead(body, start + 200)).toBeNull();
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

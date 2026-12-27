import { describe, expect, it } from "vitest";
import { readHead } from "./page";

const bytes = (text: string) => new TextEncoder().encode(text);
const later = () => performance.now() + 5000;

const reading = (chunks: Iterable<string>) => {
  let read = 0;
  const body = (async function* () {
    for (const chunk of chunks) {
      read++;
      yield bytes(chunk);
    }
  })();
  return { body, read: () => read };
};

describe("readHead", () => {
  it("stops once the title and the start of the body are in", async () => {
    const page = reading(["<head><title>A</title>", "</head><body>", "the rest", "of it"]);
    const head = await readHead(page.body, later());
    expect(new TextDecoder().decode(head!.bytes)).toBe("<head><title>A</title></head><body>");
    expect(page.read()).toBe(2);
  });

  it("sees tags that are split over chunks", async () => {
    const page = reading([..."<title>A</title><meta property='og:title' content='B'>", "the rest"]);
    await readHead(page.body, later());
    expect(page.read()).toBe("<title>A</title><meta property='og:title".length);
  });

  it("keeps the start of the page, where the charset is", async () => {
    const page = reading(['<meta charset="iso-8859-1">', "x".repeat(5000), "y"]);
    const head = await readHead(page.body, later());
    expect(head!.start).toHaveLength(4096);
    expect(head!.start).toContain("iso-8859-1");
  });
});

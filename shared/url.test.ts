import { describe, expect, it } from "vitest";
import { linkKey, normalizeUrl } from "./url";

describe("normalizeUrl", () => {
  it("adds https:// when the scheme is missing", () => {
    expect(normalizeUrl("example.com/page")).toBe("https://example.com/page");
    expect(normalizeUrl("  news.ycombinator.com/item?id=8863 ")).toBe(
      "https://news.ycombinator.com/item?id=8863"
    );
  });

  it("doesn't take a port for a scheme", () => {
    expect(normalizeUrl("example.com:8080/x")).toBe("https://example.com:8080/x");
    expect(normalizeUrl("localhost:3000")).toBe("http://localhost:3000/");
    expect(normalizeUrl("tel:5551234")).toBeNull();
    expect(normalizeUrl("javascript:1")).toBeNull();
  });

  it("rejects what isn't a web address", () => {
    expect(normalizeUrl("hello")).toBeNull();
    expect(normalizeUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeUrl("ftp://example.com")).toBeNull();
    expect(normalizeUrl(42)).toBeNull();
  });

  it("drops campaign and click ids everywhere", () => {
    expect(
      normalizeUrl("https://example.com/a?utm_source=x&utm_medium=y&id=7&fbclid=abc")
    ).toBe("https://example.com/a?id=7");
  });

  it("drops YouTube's share id but keeps the video, start time and playlist", () => {
    expect(normalizeUrl("https://youtu.be/dQw4w9WgXcQ?si=Xy12abcDEF")).toBe(
      "https://youtu.be/dQw4w9WgXcQ"
    );
    expect(
      normalizeUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42&list=PL1&pp=ygU&feature=shared")
    ).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42&list=PL1");
  });

  it("keeps site-specific names on other sites", () => {
    expect(normalizeUrl("https://example.com/search?si=1&s=2&t=3")).toBe(
      "https://example.com/search?si=1&s=2&t=3"
    );
  });

  it("leaves a query alone when there's nothing to drop", () => {
    const url = "https://www.google.com/maps/place/Stockholm/@59.3,18.0,12z?entry=ttu&g_ep=EgoyMDI0";
    expect(normalizeUrl(url)).toBe(url);
  });
});

describe("linkKey", () => {
  it("matches the same page across schemes, www and trailing slashes", () => {
    expect(linkKey("https://www.example.com/a/")).toBe(linkKey("http://example.com/a"));
    expect(linkKey("https://example.com/a?x=1")).not.toBe(linkKey("https://example.com/a?x=2"));
    expect(linkKey("https://example.com/a")).not.toBe(linkKey("https://example.com/b"));
  });

  it("matches a YouTube video whichever address it was shared from", () => {
    const key = linkKey("https://www.youtube.com/watch?v=jNQXAC9IVRw");
    for (const url of [
      "https://youtube.com/watch?v=jNQXAC9IVRw&t=4",
      "https://youtu.be/jNQXAC9IVRw",
      "https://m.youtube.com/watch?v=jNQXAC9IVRw",
      "https://www.youtube.com/shorts/jNQXAC9IVRw",
    ]) {
      expect(linkKey(url)).toBe(key);
    }
    expect(linkKey("https://www.youtube.com/@veritasium")).toBe("youtube.com/@veritasium");
  });
});

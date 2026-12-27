import { describe, expect, it } from "vitest";
import { coversIn, iconsIn } from "./find";

const page = new URL("https://site.test/blog/post");
const icons = (html: string) => iconsIn(html, page).map(String);
const covers = (html: string) => coversIn(html, page).map(String);

describe("iconsIn", () => {
  it("puts a sharp one first and a phone's near the end", () => {
    expect(
      icons(`
        <link rel="apple-touch-icon" href="/phone.png">
        <link rel="icon" sizes="16x16" href="/16.png">
        <link rel="shortcut icon" href="/any.ico">
        <link rel="icon" sizes="32x32" href="/32.png">
        <link rel="icon" type="image/svg+xml" href="/drawing.svg">
        <link rel="icon" sizes="96x96" href="/96.png">
        <link rel="mask-icon" href="/mask.svg"><link rel="stylesheet" href="/a.css">`)
    ).toEqual(["96.png", "drawing.svg", "32.png", "any.ico", "phone.png", "16.png"].map((f) => `https://site.test/${f}`));
  });

  it("leaves icons for dark tabs until last", () => {
    expect(
      icons(`<link rel=icon href=/white.png media="(prefers-color-scheme: dark)"><link rel=icon href=/black.png>`)
    ).toEqual(["https://site.test/black.png", "https://site.test/white.png"]);
  });

  it("follows <base>, relative addresses and entities", () => {
    expect(icons(`<link rel="icon" href="a.png?x=1&amp;y=2">`)).toEqual(["https://site.test/blog/a.png?x=1&y=2"]);
    expect(icons(`<base href="//cdn.test/x/"><link rel="icon" href="a.png">`)).toEqual(["https://cdn.test/x/a.png"]);
  });

  it("reads an icon written out in the page, brackets and all", () => {
    const svg = `data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22><text>🌊</text></svg>`;
    const [icon] = iconsIn(`<link rel="icon" href="${svg}"><link rel="icon" href="/b.png">`, page);
    expect(decodeURIComponent(icon.href)).toContain("<text>🌊</text></svg>");
  });

  it("only takes web and data addresses", () => {
    expect(icons(`<link rel=icon href="javascript:alert(1)"><link rel=icon href="file:///etc/passwd"><link rel=icon>`)).toEqual([]);
  });
});

describe("coversIn", () => {
  it("prefers og:image, and falls back to Twitter's", () => {
    expect(
      covers(`<meta name="twitter:image" content="/t.png"><meta property="og:image" content="/o.png">`)
    ).toEqual(["https://site.test/o.png", "https://site.test/t.png"]);
    expect(covers(`<meta name="twitter:image:src" content="https://cdn.test/t.png">`)).toEqual(["https://cdn.test/t.png"]);
    expect(covers(`<meta property="og:image" content=""><title>og:image</title>`)).toEqual([]);
  });
});

// As in services/title/slow.test.ts: the server has one thread
describe("pages built to be slow", () => {
  const SIZE = 1_000_000;
  const cases: Record<string, string> = {
    "tags that never close": "<link ".repeat(SIZE / 6),
    "quotes that never close": `<link "`.repeat(SIZE / 7),
    "one endless tag": `<link rel=icon ${"a ".repeat(SIZE / 2)}>`,
    "one endless name": `<meta ${"a".repeat(SIZE)}>`,
    "a tag of blanks": `<meta a${" ".repeat(SIZE)}>`,
    "thousands of icons": `<link rel=icon href=/a>`.repeat(SIZE / 23),
  };
  for (const [name, html] of Object.entries(cases)) {
    it(name, () => {
      const start = performance.now();
      iconsIn(html, page);
      coversIn(html, page);
      expect(performance.now() - start).toBeLessThan(1000);
    });
  }
});

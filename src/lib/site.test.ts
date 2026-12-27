import { describe, expect, it } from "vitest";
import { hueOf, siteName } from "./site";

describe("siteName", () => {
  it("is what people call the site", () => {
    for (const [domain, name] of [
      ["python.org", "python"],
      ["docs.python.org", "python"],
      ["news.bbc.co.uk", "bbc"],
      ["shop.com.au", "shop"],
      ["co.uk", "co"],
      ["ann.github.io", "ann"],
      ["github.io", "github"],
      ["t.co", "t"],
      ["x.com:8080", "x"],
      ["localhost", "localhost"],
      ["192.168.0.10", "192.168.0.10"],
      ["not an address", "not an address"],
      ["", ""],
    ]) {
      expect([domain, siteName(domain)]).toEqual([domain, name]);
    }
  });
});

describe("hueOf", () => {
  const luminance = (hex: string) =>
    [1, 3, 5]
      .map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);

  it("is one colour per site, on which white can be read", () => {
    expect(hueOf("docs.python.org")).toBe(hueOf("python.org"));
    for (let i = 0; i < 200; i++) {
      expect(1.05 / (luminance(hueOf(`site${i}.test`)) + 0.05)).toBeGreaterThan(4.5);
    }
  });
});

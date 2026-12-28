import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, inlineScriptHashes } from "./headers";

describe("contentSecurityPolicy", () => {
  it("allows index.html's own inline script by its hash, and no others", () => {
    const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
    const hashes = inlineScriptHashes(html);
    expect(hashes).toHaveLength(1);
    const scripts = /script-src ([^;]+)/.exec(contentSecurityPolicy(html))![1];
    expect(scripts).toContain(hashes[0]);
    expect(scripts).not.toContain("unsafe-inline");
  });

  it("asks nobody else for the sites' icons", () => {
    const images = /img-src ([^;]+)/.exec(contentSecurityPolicy(""))![1];
    expect(images).not.toMatch(/www\.google|gstatic/);
  });

  it("can't be framed", () => {
    expect(contentSecurityPolicy("")).toContain("frame-ancestors 'none'");
  });
});

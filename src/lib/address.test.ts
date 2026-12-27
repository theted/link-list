import { describe, expect, it } from "vitest";
import { addressesIn, addressIn, isClearlyAddress, isPlainlyAddress } from "./address";

describe("addressIn", () => {
  it("reads addresses with and without a scheme", () => {
    expect(addressIn("example.com")).toBe("https://example.com/");
    expect(addressIn(" https://example.com/a b ".replace(" b", ""))).toBe("https://example.com/a");
    expect(addressIn("localhost:3000/x")).toBe("http://localhost:3000/x");
    expect(addressIn("räksmörgås.se")).toMatch(/^https:\/\/xn--/);
  });

  it("leaves searches alone", () => {
    for (const text of ["react", "css grid", "3.14", "e.g. this", "what?", "javascript:alert(1)", ""]) {
      expect(addressIn(text), text).toBeNull();
    }
  });
});

describe("isPlainlyAddress", () => {
  it("is sure only with a scheme, www, a path or a port", () => {
    expect(["https://a.se", "www.a.se", "a.se/b", "a.se:8080"].every(isPlainlyAddress)).toBe(true);
    expect(["node.js", "a.se", "and/or", "tcp/ip"].some(isPlainlyAddress)).toBe(false);
  });
});

describe("isClearlyAddress", () => {
  it("takes a scheme, a path, or an ending that's a site's", () => {
    for (const text of [
      "https://node.js",
      "www.anything.museum",
      "docs.rs/serde",
      "example.com",
      "Räksmörgås.se",
      "bbc.co.uk",
      "a.se:8080",
      "localhost:3000",
      "192.168.1.1:8080",
      "example.org?q=1",
    ]) {
      expect(isClearlyAddress(text), text).toBe(true);
    }
  });

  it("leaves names of files, libraries and code to the search", () => {
    for (const text of [
      "node.js",
      "Vue.js",
      "README.md",
      "main.py",
      "lib.rs",
      "deploy.sh",
      "main.ts:42",
      "Safari.app",
      "archive.zip",
      "ASP.NET",
      "socket.io",
      "user.id",
      "1.2.3.4",
      "react",
    ]) {
      expect(isClearlyAddress(text), text).toBe(false);
    }
  });
});

describe("addressesIn", () => {
  it("takes a list of addresses, once each", () => {
    expect(addressesIn("a.se\nhttps://b.se/x\r\n a.se")).toEqual(["https://a.se/", "https://b.se/x"]);
  });

  it("takes nothing from text that only mentions one", () => {
    expect(addressesIn("see https://a.se for more")).toEqual([]);
  });
});

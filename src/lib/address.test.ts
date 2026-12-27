import { describe, expect, it } from "vitest";
import { addressesIn, addressIn, isPlainlyAddress } from "./address";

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

describe("addressesIn", () => {
  it("takes a list of addresses, once each", () => {
    expect(addressesIn("a.se\nhttps://b.se/x\r\n a.se")).toEqual(["https://a.se/", "https://b.se/x"]);
  });

  it("takes nothing from text that only mentions one", () => {
    expect(addressesIn("see https://a.se for more")).toEqual([]);
  });
});

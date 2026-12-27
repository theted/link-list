import { describe, expect, it } from "vitest";
import { cleanTitle, isPrivateAddress } from "./title";

describe("cleanTitle", () => {
  it("drops characters that can't be stored or that reorder the text around them", () => {
    expect(cleanTitle("Zero&#0;byte")).toBe("Zerobyte");
    expect(cleanTitle("half &#xD800;pair")).toBe("half pair");
    expect(cleanTitle("safe\u202Egnp.exe")).toBe("safegnp.exe");
    expect(cleanTitle("two\n  lines")).toBe("two lines");
    expect(cleanTitle("&#0;")).toBeNull();
  });

  it("never cuts an emoji in half", () => {
    const title = cleanTitle("a".repeat(255) + "😀😀")!;
    expect([...title]).toHaveLength(256);
    expect(title.endsWith("😀")).toBe(true);
  });
});

describe("isPrivateAddress", () => {
  it("only lets public unicast addresses through", () => {
    for (const ip of [
      "64:ff9b:1::a00:1", // NAT64 for local use
      "100::1", // discard
      "2001:20::1", // ORCHID
      "3fff::1", // documentation
      "5f00::1", // segment routing
      "::ffff:0:7f00:1",
      "4000::1", // not handed out
      "192.88.99.1", // old 6to4 relays
    ]) {
      expect(isPrivateAddress(ip), ip).toBe(true);
    }
    for (const ip of ["2606:4700::1111", "2a00:1450:400f:80d::200e", "64:ff9b::808:808", "1.1.1.1"]) {
      expect(isPrivateAddress(ip), ip).toBe(false);
    }
  });
});

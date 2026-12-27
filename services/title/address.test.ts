import { describe, expect, it } from "vitest";
import { isPrivateAddress } from "./address";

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

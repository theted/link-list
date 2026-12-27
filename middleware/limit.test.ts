import type { Request, Response } from "express";
import { describe, expect, it } from "vitest";
import { byAddress, rateLimit } from "./limit";

const setup = (max: number) => {
  let time = 0;
  const limit = rateLimit({
    max,
    windowMs: 1000,
    key: (req) => req.ip!,
    message: "slow down",
    now: () => time,
  });
  // "ok" when the request got through, otherwise the answer
  const ask = (ip: string) => {
    let result: unknown = "nothing";
    const res = {
      setHeader: () => res,
      status: (code: number) => ({ json: () => (result = code) }),
    } as unknown as Response;
    limit({ ip } as Request, res, () => (result = "ok"));
    return result;
  };
  return { ask, wait: (ms: number) => (time += ms) };
};

describe("rateLimit", () => {
  it("refuses past the allowance, per key, until the window ends", () => {
    const { ask, wait } = setup(2);
    expect([ask("a"), ask("a"), ask("a")]).toEqual(["ok", "ok", 429]);
    expect(ask("b")).toBe("ok");
    wait(999);
    expect(ask("a")).toBe(429);
    wait(1);
    expect(ask("a")).toBe("ok");
  });
});

describe("byAddress", () => {
  const key = (ip: string) => byAddress({ ip } as Request);

  it("treats an IPv6 /64 as one visitor", () => {
    expect(key("2001:db8:1:2:aaaa::1")).toBe(key("2001:db8:1:2:bbbb::9"));
    expect(key("2001:db8:1:2::1")).not.toBe(key("2001:db8:1:3::1"));
    expect(key("::1")).toBe("0:0:0:0");
  });

  it("leaves IPv4 alone, also when it's mapped", () => {
    expect(key("192.0.2.7")).toBe("192.0.2.7");
    expect(key("::ffff:192.0.2.7")).toBe("::ffff:192.0.2.7");
  });
});

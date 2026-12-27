import { describe, expect, it } from "vitest";
import { groupByPeriod, periodOf } from "./time";

const now = new Date(2026, 11, 27, 9, 0);
const at = (...args: [number, number, number, number?]) => new Date(...args);
const key = (date: Date) => periodOf(date, now).key;

describe("periodOf", () => {
  it("goes by the calendar, not by hours passed", () => {
    expect(key(at(2026, 11, 27, 0))).toBe("today");
    expect(key(at(2026, 11, 26, 23))).toBe("week");
    expect(key(at(2026, 11, 21, 0))).toBe("week");
    expect(key(at(2026, 11, 20, 23))).toBe("2026-12");
  });

  it("puts a clock that runs ahead under today", () => {
    expect(key(at(2026, 11, 28))).toBe("today");
  });

  it("never gets shallower further back", () => {
    let last = 0;
    for (let days = 0; days < 1200; days++) {
      const { depth } = periodOf(new Date(2026, 11, 27 - days, 12), now);
      expect(depth).toBeGreaterThanOrEqual(last);
      last = depth;
    }
    expect(last).toBe(8);
  });

  it("names the year only when it's another one", () => {
    expect(periodOf(at(2026, 0, 5), now)).toMatchObject({ label: "January", year: null });
    expect(periodOf(at(2025, 11, 5), now)).toMatchObject({ label: "December", year: "2025" });
  });

  it("handles a week that crosses into last month", () => {
    const early = new Date(2027, 0, 2);
    expect(periodOf(at(2026, 11, 30), early).key).toBe("week");
    expect(periodOf(at(2026, 11, 20), early)).toMatchObject({ key: "2026-12", year: "2026", depth: 3 });
  });
});

describe("groupByPeriod", () => {
  it("keeps the order and loses nothing", () => {
    const items = [0, 0, 3, 10, 40, 41, 400].map((days) => ({
      createdAt: new Date(2026, 11, 27 - days, 8).toISOString(),
    }));
    const groups = groupByPeriod(items, now);
    expect(groups.map((g) => g.items.length)).toEqual([2, 1, 1, 2, 1]);
    expect(groups.flatMap((g) => g.items)).toEqual(items);
  });
});

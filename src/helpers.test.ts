import { describe, expect, it } from "vitest";
import { safeHref } from "./helpers";

describe("safeHref", () => {
  it("passes web addresses through as they are", () => {
    expect(safeHref("https://example.com/a?utm_source=x")).toBe("https://example.com/a?utm_source=x");
    expect(safeHref("HTTP://example.com")).toBe("HTTP://example.com");
  });

  it("adds a missing scheme, and links to nothing else", () => {
    expect(safeHref("example.com/a")).toBe("https://example.com/a");
    expect(safeHref("javascript:alert(1)")).toBeUndefined();
    expect(safeHref(" JavaScript:alert(1)")).toBeUndefined();
    expect(safeHref("data:text/html,x")).toBeUndefined();
  });
});

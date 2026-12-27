import { describe, expect, it } from "vitest";
import { cleanTitle } from "./text";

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

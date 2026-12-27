import { describe, expect, it } from "vitest";
import type { Link } from "@/api";
import { toBookmarksFile } from "./bookmarks";

const link = (id: number, url: string, title: string | null, categoryId: number | null): Link => ({
  id,
  url,
  title,
  categoryId,
  createdAt: "2026-10-14T12:00:00.000Z",
});

describe("toBookmarksFile", () => {
  const file = toBookmarksFile(
    [
      link(1, 'https://a.se/?q="x"&y=1', "<script>alert(1)</script> & co", 1),
      link(2, "https://b.se/", null, null),
      link(3, "javascript:alert(1)", "old", null),
      link(4, "old.example/page", null, 1),
    ],
    [{ id: 1, name: "Tom & Jerry" }]
  );

  it("puts categories in folders and dates in seconds", () => {
    expect(file).toContain("<DT><H3>Tom &amp; Jerry</H3>");
    expect(file).toContain('ADD_DATE="1791979200"');
    expect(file).toContain('<A HREF="https://b.se/" ADD_DATE="1791979200">b.se</A>');
  });

  it("gives an old address without a scheme one", () => {
    expect(file).toContain('<A HREF="https://old.example/page" ADD_DATE="1791979200">old.example/page</A>');
  });

  it("escapes what's in the links, and leaves out what isn't one", () => {
    expect(file).toContain('HREF="https://a.se/?q=&quot;x&quot;&amp;y=1"');
    expect(file).toContain("&lt;script&gt;alert(1)&lt;/script&gt; &amp; co");
    expect(file).not.toContain("javascript:");
  });
});

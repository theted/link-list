import { describe, expect, it } from "vitest";
import type { Link } from "@/api";
import { indexLinks, pieces, search, termsOf } from "./search";

const link = (id: number, title: string | null, url: string, categoryId: number | null = null, createdAt = "2026-10-14T12:00:00Z"): Link =>
  ({ id, title, url, categoryId, createdAt });

const links = [
  link(1, "PostgreSQL: Documentation: JSON Functions", "https://www.postgresql.org/docs/current/functions-json.html", 1),
  link(2, "Köttbullar med gräddsås", "https://www.ica.se/recept/kottbullar", 2, "2025-03-02T12:00:00Z"),
  link(3, null, "https://example.com/caf%C3%A9/menu"),
];
const index = indexLinks(links, [
  { id: 1, name: "Docs" },
  { id: 2, name: "Recipes" },
]);
const find = (query: string) => search(index, termsOf(query)).map((l) => l.id);

describe("search", () => {
  it("wants every word, in any order and anywhere", () => {
    expect(find("json postgres")).toEqual([1]);
    expect(find("docs json")).toEqual([1]);
    expect(find("json recipes")).toEqual([]);
    expect(find("  ")).toEqual([1, 2, 3]);
  });

  it("ignores case and accents, both ways", () => {
    expect(find("KOTTBULLAR")).toEqual([2]);
    expect(find("gräddsås")).toEqual([2]);
    expect(find("café")).toEqual([3]);
  });

  it("knows months and years", () => {
    expect(find("oct")).toEqual([1, 3]);
    expect(find("march 2025")).toEqual([2]);
    expect(find("october 2025")).toEqual([]);
  });

  it("finds a pasted address however it's written", () => {
    expect(find("https://www.postgresql.org/docs/")).toEqual([1]);
    expect(find("http://ica.se")).toEqual([2]);
  });
});

describe("pieces", () => {
  const hits = (text: string, query: string) =>
    pieces(text, termsOf(query)).filter((p) => p.hit).map((p) => p.text);

  it("marks what was matched, in the text as it's written", () => {
    expect(hits("Köttbullar med gräddsås", "graddsas kott")).toEqual(["Kött", "gräddsås"]);
    expect(hits("aaa", "a")).toEqual(["aaa"]);
    expect(hits("nothing here", "xyz")).toEqual([]);
  });

  it("always adds up to the text", () => {
    for (const text of ["İstanbul 😀 straße", "e\u0301clair", ""]) {
      expect(pieces(text, ["s", "e"]).map((p) => p.text).join("")).toBe(text);
    }
  });
});

import { describe, expect, it } from "vitest";
import type { Link } from "@/api";
import { iconsBySite } from "./icons";

const link = (id: number, url: string, pictureKey?: string): Link => ({
  id,
  url,
  title: null,
  createdAt: "2026-01-01T00:00:00Z",
  categoryId: null,
  pictureKey,
});

describe("iconsBySite", () => {
  it("shows all of a site's links with the first one's icon", () => {
    const icons = iconsBySite([
      link(9, "https://www.a.test/new", "k9"),
      link(4, "http://a.test/old", "k4"),
      link(7, "https://b.test/", "k7"),
    ]);
    expect([...icons]).toEqual([
      ["a.test", "/api/pictures/4/icon?key=k4"],
      ["b.test", "/api/pictures/7/icon?key=k7"],
    ]);
  });

  it("leaves out links that are still being saved", () => {
    expect(iconsBySite([link(-1.5, "https://a.test/")]).size).toBe(0);
  });
});

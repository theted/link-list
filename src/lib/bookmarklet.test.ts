import { describe, expect, it } from "vitest";
import { bookmarklet, readShared } from "./bookmarklet";

describe("bookmarklet", () => {
  it("hands over the page's address and title, unharmed", () => {
    const code = bookmarklet("https://list.test").replace(/^javascript:/, "");
    let opened = "";
    const page = { href: "https://a.se/?q=1&r=å#top" };
    new Function("window", "location", "document", code)(
      { open: (url: string) => (opened = url) },
      page,
      { title: "50% off & more #1" }
    );
    const url = new URL(opened);
    expect(url.pathname + url.search).toBe("/save");
    expect(readShared(url)).toEqual({ url: page.href, title: "50% off & more #1" });
  });
});

describe("readShared", () => {
  it("finds the address where Android puts it", () => {
    const search = "?title=A%20page&text=Look%20https%3A%2F%2Fa.se%2Fx";
    expect(readShared({ hash: "", search })).toEqual({ url: "https://a.se/x", title: "A page" });
    expect(readShared({ hash: "", search: "" })).toEqual({ url: null, title: "" });
  });
});

import { describe, expect, it } from "vitest";
import { isPrivateAddress } from "./address";
import { apiUrlFor } from "./apis";
import { isUseful, titleFromHtml, titleFromSlug } from "./html";

const page = (head: string, body = "") =>
  `<!DOCTYPE html><html><head>${head}</head><body>${body}</body></html>`;

describe("titleFromHtml", () => {
  const url = new URL("https://example.com/post/1");

  it("reads and tidies the <title>", () => {
    expect(
      titleFromHtml(page('<title data-rh="true">\n  Tom &amp; Jerry&#39;s &#x1F600;\n</title>'), url)
    ).toBe("Tom & Jerry's 😀");
  });

  it("prefers og:title when it's the same title without the site's name", () => {
    const yt = new URL("https://www.youtube.com/@veritasium");
    expect(
      titleFromHtml(
        page('<title>Veritasium - YouTube</title><meta property="og:title" content="Veritasium">'),
        yt
      )
    ).toBe("Veritasium");
  });

  it("keeps <title> when og:title is only the site's name", () => {
    expect(
      titleFromHtml(
        page('<title>Why we moved to Postgres - The Example Blog</title><meta property="og:title" content="The Example Blog">'),
        new URL("https://blog.example.com/why-we-moved")
      )
    ).toBe("Why we moved to Postgres - The Example Blog");
  });

  it("keeps <title> when og:title says something else", () => {
    expect(
      titleFromHtml(
        page(
          '<meta content="jack (@jack) on X" property="og:title"><title>jack on X: &quot;just setting up my twttr&quot; / X</title>'
        ),
        new URL("https://x.com/jack/status/20")
      )
    ).toBe('jack on X: "just setting up my twttr" / X');
  });

  it("uses og:title when <title> is only the site's name", () => {
    expect(
      titleFromHtml(
        page(
          '<title>Instagram</title><meta property="og:title" content="Everyday Astronaut on Instagram: &quot;I love &#064;spacecenter&quot;">'
        ),
        new URL("https://www.instagram.com/p/CUbHfhpswxt/")
      )
    ).toBe('Everyday Astronaut on Instagram: "I love @spacecenter"');
  });

  it("takes the last title in <head>, as pages that rewrite it do", () => {
    expect(
      titleFromHtml(
        page("<title>Medium</title><title>Presentational and Container Components | by Dan Abramov</title>"),
        new URL("https://medium.com/@dan_abramov/smart-and-dumb-components-7ca2f9a7c7d0")
      )
    ).toBe("Presentational and Container Components | by Dan Abramov");
  });

  it("finds a title after <body>, but not an SVG's over the real one", () => {
    expect(titleFromHtml(page("", "<title>Late title</title>"), url)).toBe("Late title");
    expect(
      titleFromHtml(page("<title>Real</title>", "<svg><title>Icon</title></svg>"), url)
    ).toBe("Real");
  });

  it("gives nothing for bot checks and consent pages", () => {
    expect(titleFromHtml(page("<title>Just a moment...</title>"), url)).toBeNull();
    expect(titleFromHtml(page("<title>Reddit - Prove your humanity</title>"), url)).toBeNull();
    expect(titleFromHtml(page("<title>Before you continue to YouTube</title>"), url)).toBeNull();
    expect(titleFromHtml(page("<title></title>"), url)).toBeNull();
  });
});

describe("isUseful", () => {
  const article = new URL("https://www.nytimes.com/2024/05/01/technology/ai.html");

  it("turns down error pages, but not titles about errors", () => {
    expect(isUseful("Error Page | eBay", article)).toBe(false);
    expect(isUseful("ERROR: The request could not be satisfied", article)).toBe(false);
    expect(isUseful("404 Not Found", article)).toBe(false);
    expect(isUseful("Sign in - Google Accounts", article)).toBe(false);
    expect(isUseful("Error handling in Rust", article)).toBe(true);
    expect(isUseful("Signing in with passkeys", article)).toBe(true);
  });

  it("turns down a bare site name for a page, but not for a home page", () => {
    expect(isUseful("nytimes.com", article)).toBe(false);
    expect(isUseful("Reddit", new URL("https://www.reddit.com/r/programming/comments/1/x/"))).toBe(false);
    expect(isUseful("Apple", new URL("https://www.apple.com/"))).toBe(true);
  });
});

describe("titleFromSlug", () => {
  it("reads words from the last part of the path", () => {
    expect(
      titleFromSlug(
        new URL(
          "https://stackoverflow.com/questions/11227809/why-is-processing-a-sorted-array-faster-than-processing-an-unsorted-array"
        )
      )
    ).toBe("Why is processing a sorted array faster than processing an unsorted array");
    expect(
      titleFromSlug(new URL("https://medium.com/@dan_abramov/smart-and-dumb-components-7ca2f9a7c7d0"))
    ).toBe("Smart and dumb components");
    expect(
      titleFromSlug(new URL("https://www.reddit.com/r/rust/comments/abc123/what_are_you_working_on/"))
    ).toBe("What are you working on");
  });

  it("looks past a trailing id", () => {
    expect(titleFromSlug(new URL("https://example.com/news/big-storm-hits-coast/12345"))).toBe(
      "Big storm hits coast"
    );
  });

  it("gives nothing for paths that aren't sentences", () => {
    expect(titleFromSlug(new URL("https://arxiv.org/pdf/1706.03762"))).toBeNull();
    expect(titleFromSlug(new URL("https://www.youtube.com/@veritasium"))).toBeNull();
    expect(titleFromSlug(new URL("https://example.com/"))).toBeNull();
    expect(titleFromSlug(new URL("https://example.com/product-detail"))).toBeNull();
    expect(titleFromSlug(new URL("https://github.com/some-org/some-repo/issues"))).toBeNull();
  });
});

describe("apiUrlFor", () => {
  const api = (url: string) => apiUrlFor(new URL(url))?.split("?")[0] ?? null;

  it("asks YouTube about videos, shorts and playlists, on any of its hosts", () => {
    for (const url of [
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://youtu.be/dQw4w9WgXcQ",
      "https://m.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://music.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://www.youtube.com/shorts/aqz-KE-bpKQ",
      "https://www.youtube.com/playlist?list=PL1",
    ]) {
      expect(api(url)).toBe("https://www.youtube.com/oembed");
    }
  });

  it("leaves YouTube channels to the page", () => {
    expect(api("https://www.youtube.com/@veritasium")).toBeNull();
  });

  it("asks Stack Exchange about questions on its sites", () => {
    expect(apiUrlFor(new URL("https://stackoverflow.com/questions/11227809/why"))).toBe(
      "https://api.stackexchange.com/2.3/questions/11227809?site=stackoverflow.com"
    );
    expect(apiUrlFor(new URL("https://unix.stackexchange.com/q/42/"))).toBe(
      "https://api.stackexchange.com/2.3/questions/42?site=unix.stackexchange.com"
    );
    expect(api("https://stackoverflow.com/users/1/someone")).toBeNull();
    expect(api("https://example.com/questions/1")).toBeNull();
  });
});

describe("isPrivateAddress", () => {
  it("keeps the server off itself, its network and the metadata service", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.18.0.5", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:a9fe:a9fe", "[::ffff:7f00:1]", "::ffff:0:7f00:1", "::7f00:1", "64:ff9b::7f00:1", "64:ff9b::a9fe:a9fe", "2002:7f00:1::", "2002:a9fe:a9fe::1", "0:0:0:0:0:ffff:127.0.0.1", "fec0::1", "ff02::1", "2001:db8::1", "fe80::1%eth0", "not an ip"]) {
      expect(isPrivateAddress(ip), ip).toBe(true);
    }
  });

  it("lets public addresses through", () => {
    for (const ip of ["8.8.8.8", "142.250.74.110", "172.32.0.1", "2a00:1450:4001::200e", "::ffff:8.8.8.8", "::ffff:808:808", "64:ff9b::808:808", "2002:808:808::1", "2606:4700:4700::1111"]) {
      expect(isPrivateAddress(ip), ip).toBe(false);
    }
  });
});

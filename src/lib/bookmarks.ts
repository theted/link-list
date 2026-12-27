import type { Category, Link } from "@/api";
import { displayUrl, safeHref } from "@/helpers";

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const seconds = (iso: string) => Math.floor(new Date(iso).getTime() / 1000);

const entry = (link: Link) =>
  `<DT><A HREF="${escape(link.url)}" ADD_DATE="${seconds(link.createdAt)}">${escape(
    link.title ?? displayUrl(link.url)
  )}</A>`;

// The bookmarks file every browser can import, with a folder per category
export const toBookmarksFile = (links: Link[], categories: Category[]) => {
  // As the list opens them: an old row without a scheme gets one
  const web = links.flatMap((l) => {
    const url = safeHref(l.url);
    return url ? [{ ...l, url }] : [];
  });
  const folders = categories.map((category) => {
    const inside = web.filter((l) => l.categoryId === category.id);
    return `<DT><H3>${escape(category.name)}</H3>\n<DL><p>\n${inside.map(entry).join("\n")}\n</DL><p>`;
  });
  const known = new Set(categories.map((c) => c.id));
  const loose = web.filter((l) => l.categoryId === null || !known.has(l.categoryId));

  return `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>link-list</TITLE>
<H1>link-list</H1>
<DL><p>
${[...folders, ...loose.map(entry)].join("\n")}
</DL><p>
`;
};

export const downloadBookmarks = (links: Link[], categories: Category[]) => {
  const blob = new Blob([toBookmarksFile(links, categories)], { type: "text/html" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `link-list-${new Date().toISOString().slice(0, 10)}.html`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

// Opens /save in a small window with the page's address and title. They go
// in the fragment, which browsers don't send, so they're not in any log.
export const bookmarklet = (origin: string) =>
  `javascript:(()=>{const e=encodeURIComponent;window.open("${origin}/save#url="+e(location.href)+"&title="+e(document.title),"link-list","width=560,height=640")})()`;

export type Shared = { url: string | null; title: string };

// What /save was opened with: the bookmarklet's fragment, or the query an
// Android phone's share sheet sends, where the address is often in the text
export const readShared = (location: { hash: string; search: string }): Shared => {
  const from = new URLSearchParams(location.hash.slice(1) || location.search);
  const text = from.get("text") ?? "";
  const url = from.get("url") || /https?:\/\/\S+/i.exec(text)?.[0] || null;
  return { url, title: (from.get("title") ?? "").trim() };
};

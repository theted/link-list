import { useCallback, useState } from "react";
import { flushSync } from "react-dom";
import { ROW } from "./useListKeys";

export type View = "list" | "covers";

const KEY = "view";

// Storage can be turned off, and then the choice lasts as long as the page
const read = (): View => {
  try {
    return localStorage.getItem(KEY) === "covers" ? "covers" : "list";
  } catch {
    return "list";
  }
};

const write = (view: View) => {
  try {
    localStorage.setItem(KEY, view);
  } catch {
    // As above
  }
};

// The link at the top of the window, under the header, and how far down it is
const reading = () => {
  const line = document.getElementById("timeline")?.getBoundingClientRect().bottom ?? 0;
  const row = [...document.querySelectorAll<HTMLElement>(ROW)].find(
    (r) => r.getBoundingClientRect().bottom > line
  );
  return row && { id: row.dataset.linkId, top: row.getBoundingClientRect().top };
};

// How the links are shown, remembered on this device. Changing it keeps the
// place in the list, and the focus on the link that had it.
export const useView = () => {
  const [view, setView] = useState(read);

  const toggle = useCallback(() => {
    const place = window.scrollY > 0 ? reading() : undefined;
    const focused = document.activeElement?.closest<HTMLElement>(ROW)?.dataset.linkId;
    const rowOf = (id: string | undefined) =>
      id ? document.querySelector<HTMLElement>(`${ROW}[data-link-id="${id}"]`) : null;

    const next = view === "list" ? "covers" : "list";
    write(next);
    flushSync(() => setView(next));

    const row = rowOf(place?.id);
    if (row && place) window.scrollBy(0, row.getBoundingClientRect().top - place.top);
    rowOf(focused)?.querySelector<HTMLElement>("[data-title]")?.focus({ preventScroll: true });
  }, [view]);

  return { view, toggle };
};

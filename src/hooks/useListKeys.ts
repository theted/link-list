import { useEffect } from "react";
import { isTyping } from "@/helpers";

export const ROW = "[data-row]";
export const FIELD = "#omnibar";
const TITLE = "[data-title]";

const rows = () => [...document.querySelectorAll<HTMLElement>(ROW)];

const focusRow = (row: HTMLElement | undefined) => {
  const title = row?.querySelector<HTMLElement>(TITLE);
  title?.focus({ preventScroll: true });
  row?.scrollIntoView({ block: "nearest" });
};

export const focusField = () => {
  const field = document.querySelector<HTMLInputElement>(FIELD);
  field?.focus();
  field?.select();
};

export const focusFirstRow = () => focusRow(rows()[0]);
export const openFirstRow = () => rows()[0]?.querySelector<HTMLElement>(TITLE)?.click();

// For a link about to be deleted: the keyboard goes to the next one, or to
// the one before it at the end of the list
export const focusNextTo = (row: HTMLElement) => {
  const all = rows();
  const at = all.indexOf(row);
  const next = all[at + 1] ?? all[at - 1];
  if (next) focusRow(next);
  else focusField();
};

// Moves through the list from wherever the keyboard is: arrows or j and k
// between links, "/" to the field. Enter needs nothing: links are links.
export const useListKeys = (onHelp: () => void) => {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      if (isTyping(event.target) || document.querySelector("dialog[open]")) return;

      if (event.key === "/") {
        event.preventDefault();
        focusField();
        return;
      }
      if (event.key === "?") {
        event.preventDefault();
        onHelp();
        return;
      }

      const row = document.activeElement?.closest<HTMLElement>(ROW) ?? null;
      const step = { j: 1, k: -1, ArrowDown: 1, ArrowUp: -1 }[event.key];
      // Arrows scroll the page as usual until a link has the focus
      if (!step || (!row && event.key.startsWith("Arrow"))) return;

      event.preventDefault();
      const all = rows();
      const next = row ? all.indexOf(row) + step : 0;
      if (next < 0) focusField();
      else focusRow(all[Math.min(next, all.length - 1)]);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onHelp]);
};

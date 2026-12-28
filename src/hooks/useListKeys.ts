import { useEffect } from "react";
import { isTyping } from "@/helpers";
import type { View } from "./useView";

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

// The nearest link in the next row of covers, or in the one before; the first
// or last of all when there's no such row
const acrossRows = (row: HTMLElement, step: number) => {
  const all = rows();
  const from = row.getBoundingClientRect();
  const beyond = (step > 0 ? all : [...all].reverse())
    .map((element) => ({ element, box: element.getBoundingClientRect() }))
    .filter(({ box }) => (box.top - from.top) * step > 1);
  if (beyond.length === 0) return step > 0 ? all.at(-1) : undefined;
  const { top } = beyond[0].box;
  return beyond
    .filter(({ box }) => Math.abs(box.top - top) <= 1)
    .sort((a, b) => Math.abs(a.box.left - from.left) - Math.abs(b.box.left - from.left))[0].element;
};

const STEPS: Record<string, number> = { j: 1, k: -1, ArrowDown: 1, ArrowUp: -1, ArrowRight: 1, ArrowLeft: -1 };

// Moves through the list from wherever the keyboard is: arrows or j and k
// between links, "/" to the field. Enter needs nothing: links are links.
// Covers stand side by side, so there the arrows go in four directions.
export const useListKeys = ({ view, onView, onHelp }: { view: View; onView: () => void; onHelp: () => void }) => {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      if (isTyping(event.target) || document.querySelector("dialog[open]")) return;

      const run = { "/": focusField, "?": onHelp, v: onView }[event.key];
      if (run) {
        event.preventDefault();
        if (!event.repeat) run();
        return;
      }

      const row = document.activeElement?.closest<HTMLElement>(ROW) ?? null;
      const step = STEPS[event.key];
      const sideways = event.key === "ArrowLeft" || event.key === "ArrowRight";
      // Arrows scroll the page as usual until a link has the focus
      if (!step || (!row && event.key.startsWith("Arrow"))) return;
      if (sideways && view === "list") return;

      event.preventDefault();
      if (row && view === "covers" && !sideways && event.key.startsWith("Arrow")) {
        const next = acrossRows(row, step);
        if (next) focusRow(next);
        else focusField();
        return;
      }
      const all = rows();
      const next = row ? all.indexOf(row) + step : 0;
      if (next < 0) focusField();
      else focusRow(all[Math.min(next, all.length - 1)]);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [view, onView, onHelp]);
};

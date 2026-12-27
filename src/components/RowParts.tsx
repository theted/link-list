// What the list and the covers have in common: a link's title, which opens
// it or can be changed, and the ways to act on it

import { useState } from "react";
import { flushSync } from "react-dom";
import { Copy, FolderInput, Pencil, Trash2 } from "lucide-react";
import type { Category, Link } from "@/api";
import { displayUrl, safeHref } from "@/helpers";
import type { Row } from "@/hooks/useRow";
import { cn } from "@/lib/utils";
import { IconButton, iconButtonClass } from "./IconButton";
import { Marked } from "./Marked";
import { MoveSelect } from "./MoveSelect";
import { TitleInput } from "./TitleInput";

type TitleProps = {
  link: Link;
  row: Row;
  titleRef: React.RefObject<HTMLAnchorElement | null>;
  terms: string[];
  className?: string;
};

export const RowTitle = ({ link, row, titleRef, terms, className }: TitleProps) =>
  row.editing ? (
    <TitleInput
      title={link.title}
      onDone={(next, byKey) => {
        flushSync(() => row.setEditing(false));
        if (next !== null) row.rename(next);
        if (byKey) titleRef.current?.focus();
      }}
    />
  ) : (
    <a
      ref={titleRef}
      data-title
      href={safeHref(link.url)}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        // The whole row opens the link; what else is in it lies above
        "line-clamp-2 text-base leading-snug underline-offset-4 wrap-anywhere after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-link group-hover:underline group-hover:decoration-2",
        link.pending
          ? "animate-pulse text-ink-soft"
          : "font-semibold text-link visited:text-visited",
        className
      )}
    >
      <Marked text={(!link.pending && link.title) || displayUrl(link.url)} terms={terms} />
    </a>
  );

// A link added a moment ago glows briefly, so the eye finds it
export const Glow = ({ since, className }: { since: number; className?: string }) => {
  const [fresh] = useState(() => Date.now() - since < 3000);
  return (
    fresh && (
      <span
        aria-hidden
        className={cn("glow pointer-events-none absolute inset-0 rounded-xl", className)}
      />
    )
  );
};

type ActionProps = { link: Link; row: Row; categories: Category[]; className?: string };

type ToolsProps = ActionProps & { selectRef: React.RefObject<HTMLSelectElement | null> };

// For a mouse or a keyboard, once the row is used
export const RowTools = ({ link, row, selectRef, categories, className }: ToolsProps) => (
  <div
    className={cn(
      "absolute z-10 flex items-center bg-surface opacity-0 transition-opacity duration-100 group-focus-within:opacity-100 group-hover:opacity-100 touch:hidden",
      className
    )}
  >
    <IconButton icon={Copy} label="Copy address" shortcut="c" onClick={row.copy} />
    <IconButton icon={Pencil} label="Rename" shortcut="e" onClick={row.edit} />
    <label
      title="Move to category (m)"
      className={cn(iconButtonClass, "relative cursor-pointer focus-within:outline-2 focus-within:outline-link")}
    >
      <FolderInput className="size-4.5" aria-hidden />
      <MoveSelect ref={selectRef} value={link.categoryId} categories={categories} onChange={row.move} />
    </label>
    <IconButton icon={Trash2} label="Delete" shortcut="Delete" onClick={row.remove} className="hover:text-danger" />
  </div>
);

const touchItemClass = "flex h-11 items-center gap-2 rounded-lg px-2.5 text-sm font-semibold";

// The same for a finger, opened with a button
export const TouchActions = ({ link, row, categories, className }: ActionProps) => (
  <div className={cn("relative z-10", className)}>
    {[
      { icon: Pencil, label: "Rename", run: row.edit },
      { icon: Copy, label: "Copy", run: row.copy },
      { icon: Trash2, label: "Delete", run: row.remove },
    ].map(({ icon: Icon, label, run }) => (
      <button
        key={label}
        type="button"
        onClick={() => {
          row.setOpen(false);
          run();
        }}
        className={touchItemClass}
      >
        <Icon className="size-4 shrink-0 text-ink-soft" aria-hidden />
        {label}
      </button>
    ))}
    <label className={cn(touchItemClass, "relative")}>
      <FolderInput className="size-4 shrink-0 text-ink-soft" aria-hidden />
      Move
      <MoveSelect
        value={link.categoryId}
        categories={categories}
        onChange={(to) => {
          row.setOpen(false);
          row.move(to);
        }}
      />
    </label>
  </div>
);

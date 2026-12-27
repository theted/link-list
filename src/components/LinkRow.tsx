import { memo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link as RouterLink } from "react-router";
import { Copy, Ellipsis, FolderInput, Pencil, Trash2 } from "lucide-react";
import type { Category, Link } from "@/api";
import { displayUrl, domainOf, safeHref } from "@/helpers";
import { useLinkActions } from "@/hooks/useLinkActions";
import { focusNextTo } from "@/hooks/useListKeys";
import { type Period, savedAt, savedAtFull } from "@/lib/time";
import { cn } from "@/lib/utils";
import { Favicon } from "./Favicon";
import { IconButton, iconButtonClass } from "./IconButton";
import { Marked } from "./Marked";
import { MoveSelect } from "./MoveSelect";
import { TitleInput } from "./TitleInput";

type Props = {
  link: Link;
  icon: string | undefined;
  period: Period;
  categories: Category[];
  showCategory: boolean;
  terms: string[];
  onSite: (domain: string) => void;
  onDelete: (link: Link) => void;
};

// Memoised: typing in the search field renders the list on every key
export const LinkRow = memo(({ link, icon, period, categories, showCategory, terms, onSite, onDelete }: Props) => {
  const { rename, move, copy } = useLinkActions(link, categories);
  const [editing, setEditing] = useState(false);
  // Touch screens have no hover to show the actions on
  const [open, setOpen] = useState(false);
  const row = useRef<HTMLLIElement>(null);
  const title = useRef<HTMLAnchorElement>(null);
  const select = useRef<HTMLSelectElement>(null);

  const domain = domainOf(link.url);
  const category = categories.find((c) => c.id === link.categoryId);
  const label = (!link.pending && link.title) || displayUrl(link.url);

  const deleteRow = () => {
    if (row.current?.contains(document.activeElement)) focusNextTo(row.current);
    onDelete(link);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.target !== title.current || event.ctrlKey || event.metaKey || event.altKey) return;
    // One press, one link: the focus moves on, and a held key would follow it
    if (event.repeat) return;
    const action = {
      e: () => setEditing(true),
      m: () => {
        select.current?.focus();
        // Not every browser opens a select from code; focused, a key does it
        select.current?.showPicker?.();
      },
      c: copy,
      Delete: deleteRow,
    }[event.key];
    if (!action || link.pending) return;
    event.preventDefault();
    action();
  };

  return (
    <li
      ref={row}
      data-row
      data-link-id={link.id}
      onKeyDown={onKeyDown}
      className={cn(
        "group relative -mx-3 flex items-start gap-x-3 rounded-xl px-3 py-2.5 focus-within:bg-surface hover:bg-surface lg:grid lg:items-center lg:gap-x-4 lg:py-2",
        showCategory
          ? "lg:grid-cols-[1.5rem_minmax(0,1fr)_10rem_7rem_5.5rem]"
          : "lg:grid-cols-[1.5rem_minmax(0,1fr)_10rem_5.5rem]"
      )}
    >
      {/* A link added a moment ago glows briefly, so the eye finds it */}
      {link.addedAt !== undefined && Date.now() - link.addedAt < 3000 && (
        <span key={link.addedAt} aria-hidden className="glow pointer-events-none absolute inset-0 rounded-xl" />
      )}
      <Favicon domain={domain} icon={icon} className="mt-px lg:mt-0" />

      <div className="min-w-0 flex-1 lg:contents">
        <div className="min-w-0">
          {editing ? (
            <TitleInput
              title={link.title}
              onDone={(next, byKey) => {
                flushSync(() => setEditing(false));
                if (next !== null) rename(next);
                if (byKey) title.current?.focus();
              }}
            />
          ) : (
            <a
              ref={title}
              data-title
              href={safeHref(link.url)}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                // The whole row opens the link; what else is in it lies above
                "line-clamp-2 text-base leading-snug underline-offset-4 wrap-anywhere after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-link group-hover:underline group-hover:decoration-2",
                link.pending
                  ? "animate-pulse text-ink-soft"
                  : "font-semibold text-link visited:text-visited"
              )}
            >
              <Marked text={label} terms={terms} />
            </a>
          )}
        </div>

        <div className="mt-0.5 flex min-w-0 items-baseline gap-x-3 text-xs text-ink-soft lg:contents">
          <button
            type="button"
            title={`Show only ${domain}`}
            onClick={() => onSite(domain)}
            className="relative z-10 min-w-0 truncate text-left hover:text-ink hover:underline"
          >
            <Marked text={domain} terms={terms} />
          </button>
          {showCategory &&
            (category ? (
              <RouterLink
                to={`/categories/${category.id}`}
                className="relative z-10 max-w-[40%] shrink-0 justify-self-start truncate hover:text-ink hover:underline lg:max-w-full"
              >
                <Marked text={category.name} terms={terms} />
              </RouterLink>
            ) : (
              <span className="hidden lg:block" />
            ))}
          <time
            dateTime={link.createdAt}
            title={savedAtFull(link.createdAt)}
            className="ml-auto shrink-0 tabular-nums lg:justify-self-end"
          >
            {savedAt(link.createdAt, period)}
          </time>
        </div>

        {open && (
          <div className="relative z-10 -ml-11 -mr-14 mt-2 flex flex-wrap">
            {[
              { icon: Pencil, label: "Rename", run: () => setEditing(true) },
              { icon: Copy, label: "Copy", run: copy },
              { icon: Trash2, label: "Delete", run: deleteRow },
            ].map(({ icon: Icon, label, run }) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  setOpen(false);
                  run();
                }}
                className="flex h-11 items-center gap-2 rounded-lg px-2.5 text-sm font-semibold"
              >
                <Icon className="size-4 text-ink-soft" aria-hidden />
                {label}
              </button>
            ))}
            <label className="relative flex h-11 items-center gap-2 rounded-lg px-2.5 text-sm font-semibold">
              <FolderInput className="size-4 text-ink-soft" aria-hidden />
              Move
              <MoveSelect
                value={link.categoryId}
                categories={categories}
                onChange={(to) => {
                  setOpen(false);
                  move(to);
                }}
              />
            </label>
          </div>
        )}
      </div>

      {!link.pending && (
        <>
          <button
            type="button"
            aria-label="Link actions"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className={cn(iconButtonClass, "relative z-10 -my-1.5 -mr-2 hidden size-11 touch:grid")}
          >
            <Ellipsis className="size-5" aria-hidden />
          </button>

          {/* Takes the place of the category and date while the row is used */}
          <div className="absolute inset-y-1 right-2 z-10 flex items-center bg-surface pl-3 opacity-0 transition-opacity duration-100 group-focus-within:opacity-100 group-hover:opacity-100 touch:hidden">
            <IconButton icon={Copy} label="Copy address" shortcut="c" onClick={copy} />
            <IconButton icon={Pencil} label="Rename" shortcut="e" onClick={() => setEditing(true)} />
            <label
              title="Move to category (m)"
              className={cn(iconButtonClass, "relative cursor-pointer focus-within:outline-2 focus-within:outline-link")}
            >
              <FolderInput className="size-4.5" aria-hidden />
              <MoveSelect ref={select} value={link.categoryId} categories={categories} onChange={move} />
            </label>
            <IconButton icon={Trash2} label="Delete" shortcut="Delete" onClick={deleteRow} className="hover:text-danger" />
          </div>
        </>
      )}
    </li>
  );
});

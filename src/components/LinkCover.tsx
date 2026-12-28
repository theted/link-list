import { memo, useEffect } from "react";
import { Link as RouterLink } from "react-router";
import { Ellipsis } from "lucide-react";
import { pictureUrl } from "@/api";
import { domainOf } from "@/helpers";
import { useRow } from "@/hooks/useRow";
import { savedAt, savedAtFull } from "@/lib/time";
import { Cover } from "./Cover";
import { Favicon } from "./Favicon";
import type { LinkRowProps } from "./LinkRow";
import { Marked } from "./Marked";
import { Glow, RowTitle, RowTools, TouchActions } from "./RowParts";

// A link by its picture: the same as a row in the list, stood on end
export const LinkCover = memo(
  ({ link, icon, period, categories, showCategory, terms, onSite, onDelete }: LinkRowProps) => {
    const { refs, ...row } = useRow(link, categories, onDelete);
    const domain = domainOf(link.url);
    const category = categories.find((c) => c.id === link.categoryId);

    // The actions lie on the picture until something else is touched
    const { open, setOpen } = row;
    useEffect(() => {
      if (!open) return;
      const close = (event: PointerEvent) => {
        if (!refs.row.current?.contains(event.target as Node)) setOpen(false);
      };
      document.addEventListener("pointerdown", close);
      return () => document.removeEventListener("pointerdown", close);
    }, [open, setOpen, refs.row]);

    return (
      <li
        ref={refs.row}
        data-row
        data-link-id={link.id}
        onKeyDown={row.onKeyDown}
        className="group relative min-w-0 rounded-[18px] p-2 focus-within:bg-surface hover:bg-surface"
      >
        {link.addedAt !== undefined && <Glow key={link.addedAt} since={link.addedAt} className="rounded-[18px]" />}
        <Cover domain={domain} picture={pictureUrl(link, "cover")} pending={link.pending} />

        <div className="mt-2.5 flex items-start gap-x-2.5">
          <Favicon domain={domain} icon={icon} className="mt-px max-sm:hidden" />
          <div className="min-w-0 flex-1">
            <RowTitle
              link={link}
              row={row}
              titleRef={refs.title}
              terms={terms}
              className="text-sm leading-snug after:rounded-[18px] max-sm:line-clamp-3"
            />
            <div className="mt-1 flex min-w-0 items-baseline gap-x-3 text-xs text-ink-soft">
              <button
                type="button"
                title={`Show only ${domain}`}
                onClick={() => onSite(domain)}
                className="relative z-10 min-w-0 truncate text-left hover:text-ink hover:underline"
              >
                <Marked text={domain} terms={terms} />
              </button>
              {showCategory && category && (
                <RouterLink
                  to={`/categories/${category.id}`}
                  className="relative z-10 max-w-[40%] shrink-0 truncate hover:text-ink hover:underline max-sm:hidden"
                >
                  <Marked text={category.name} terms={terms} />
                </RouterLink>
              )}
              <time
                dateTime={link.createdAt}
                title={savedAtFull(link.createdAt)}
                className="ml-auto shrink-0 tabular-nums"
              >
                {savedAt(link.createdAt, period)}
              </time>
            </div>
          </div>
        </div>

        {!link.pending && (
          <>
            {row.open ? (
              <TouchActions
                link={link}
                row={row}
                categories={categories}
                className="absolute inset-x-2 top-2 grid aspect-[40/21] min-h-22 grid-cols-2 content-evenly rounded-[10px] bg-surface shadow-[0_10px_30px_rgb(1_8_37/0.28)] *:gap-1.5 *:px-2 *:text-xs"
              />
            ) : (
              <button
                type="button"
                aria-label="Link actions"
                aria-haspopup="true"
                onClick={() => row.setOpen(true)}
                className="absolute right-2 top-2 z-10 hidden size-11 place-items-center touch:grid"
              >
                <span className="grid size-7 place-items-center rounded-full bg-surface text-ink">
                  <Ellipsis className="size-4.5" aria-hidden />
                </span>
              </button>
            )}
            <RowTools
              link={link}
              row={row}
              selectRef={refs.select}
              categories={categories}
              className="right-3.5 top-3.5 rounded-xl p-0.5 ring-1 ring-rule"
            />
          </>
        )}
      </li>
    );
  }
);

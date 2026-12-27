import { memo } from "react";
import { Link as RouterLink } from "react-router";
import { Ellipsis } from "lucide-react";
import type { Category, Link } from "@/api";
import { domainOf } from "@/helpers";
import { useRow } from "@/hooks/useRow";
import { type Period, savedAt, savedAtFull } from "@/lib/time";
import { cn } from "@/lib/utils";
import { Favicon } from "./Favicon";
import { iconButtonClass } from "./IconButton";
import { Marked } from "./Marked";
import { Glow, RowTitle, RowTools, TouchActions } from "./RowParts";

export type LinkRowProps = {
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
export const LinkRow = memo(
  ({ link, icon, period, categories, showCategory, terms, onSite, onDelete }: LinkRowProps) => {
    const { refs, ...row } = useRow(link, categories, onDelete);
    const domain = domainOf(link.url);
    const category = categories.find((c) => c.id === link.categoryId);

    return (
      <li
        ref={refs.row}
        data-row
        data-link-id={link.id}
        onKeyDown={row.onKeyDown}
        className={cn(
          "group relative -mx-3 flex items-start gap-x-3 rounded-xl px-3 py-2.5 focus-within:bg-surface hover:bg-surface lg:grid lg:items-center lg:gap-x-4 lg:py-2",
          showCategory
            ? "lg:grid-cols-[1.5rem_minmax(0,1fr)_10rem_7rem_5.5rem]"
            : "lg:grid-cols-[1.5rem_minmax(0,1fr)_10rem_5.5rem]"
        )}
      >
        {link.addedAt !== undefined && <Glow key={link.addedAt} since={link.addedAt} />}
        <Favicon domain={domain} icon={icon} className="mt-px lg:mt-0" />

        <div className="min-w-0 flex-1 lg:contents">
          <div className="min-w-0">
            <RowTitle link={link} row={row} titleRef={refs.title} terms={terms} />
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

          {row.open && (
            <TouchActions link={link} row={row} categories={categories} className="-ml-11 -mr-14 mt-2 flex flex-wrap" />
          )}
        </div>

        {!link.pending && (
          <>
            <button
              type="button"
              aria-label="Link actions"
              aria-expanded={row.open}
              onClick={() => row.setOpen((o) => !o)}
              className={cn(iconButtonClass, "relative z-10 -my-1.5 -mr-2 hidden size-11 touch:grid")}
            >
              <Ellipsis className="size-5" aria-hidden />
            </button>

            {/* Takes the place of the category and date while the row is used */}
            <RowTools
              link={link}
              row={row}
              selectRef={refs.select}
              categories={categories}
              className="inset-y-1 right-2 pl-3"
            />
          </>
        )}
      </li>
    );
  }
);

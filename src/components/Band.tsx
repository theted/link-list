import type { Category, Link } from "@/api";
import { domainOf } from "@/helpers";
import type { View } from "@/hooks/useView";
import { matchesDate } from "@/lib/search";
import { dateWords, type Group } from "@/lib/time";
import { cn } from "@/lib/utils";
import { LinkCover } from "./LinkCover";
import { LinkRow } from "./LinkRow";
import { Marked } from "./Marked";

type Props = {
  group: Group<Link>;
  view: View;
  // The icon of each site, by its domain
  icons: Map<string, string | undefined>;
  categories: Category[];
  showCategory: boolean;
  terms: string[];
  onSite: (domain: string) => void;
  onDelete: (link: Link) => void;
};

// The pictures line up with the rest of the page; the room around them, which
// shows when one is pointed at, reaches past it
export const coversClass =
  "-mx-2 grid grid-cols-2 gap-x-0 gap-y-4 sm:gap-x-1 lg:grid-cols-3";

// One period of the list, coloured by its age from edge to edge
export const Band = ({
  group: { period, items },
  view,
  icons,
  categories,
  showCategory,
  terms,
  onSite,
  onDelete,
}: Props) => {
  // Marks the heading when it's the date that was searched for
  const words = dateWords(items[0].createdAt);
  const dateTerms = terms.filter((t) => matchesDate(words, t));
  const heading = `t-${period.key}-heading`;
  const Item = view === "covers" ? LinkCover : LinkRow;

  return (
    <section
      id={`t-${period.key}`}
      aria-labelledby={heading}
      className={`depth-${period.depth} band scroll-mt-[calc(var(--bar)+var(--strip))] bg-paper text-ink`}
    >
      <div className="page md:grid md:grid-cols-[var(--margin)_minmax(0,1fr)] md:gap-x-8">
        <header className="sticky top-[calc(var(--bar)+var(--strip))] z-10 -mx-4 flex items-baseline gap-3 self-start bg-paper px-4 pb-1 pt-5 after:absolute after:inset-x-0 after:top-full after:h-2.5 after:bg-linear-to-b after:from-paper md:static md:after:hidden md:mx-0 md:block md:px-0 md:py-8">
          <div className="md:sticky md:top-[calc(var(--bar)+var(--strip)+2rem)]">
            <h2 id={heading} className="condensed whitespace-nowrap text-lg font-extrabold leading-none tracking-[-0.025em] md:text-2xl">
              <Marked text={period.label} terms={period.key.includes("-") ? dateTerms : []} />
              {period.year && (
                <span className="font-semibold text-ink-soft max-md:ml-2 md:mt-1 md:block md:text-lg">
                  <Marked text={period.year} terms={dateTerms} />
                </span>
              )}
            </h2>
          </div>
        </header>
        {/* Isolated, so nothing in it rises above the heading that stays put */}
        <ul className={cn("isolate", view === "covers" ? `${coversClass} pb-6 md:py-7` : "pb-5 md:py-6")}>
          {items.map((link) => (
            <Item
              key={link.clientKey ?? link.id}
              link={link}
              icon={icons.get(domainOf(link.url))}
              period={period}
              categories={categories}
              showCategory={showCategory}
              terms={terms}
              onSite={onSite}
              onDelete={onDelete}
            />
          ))}
        </ul>
      </div>
    </section>
  );
};

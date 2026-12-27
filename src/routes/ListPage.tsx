import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { Link as RouterLink, useParams } from "react-router";
import { type Category, type Link, useCategories, useLinks } from "@/api";
import { Band } from "@/components/Band";
import { CategoryTabs } from "@/components/CategoryTabs";
import { EmptyList } from "@/components/EmptyList";
import { ListSkeleton } from "@/components/ListSkeleton";
import { Notice, textLinkClass } from "@/components/Notice";
import { Omnibar } from "@/components/Omnibar";
import { SaveAnywhereDialog } from "@/components/SaveAnywhereDialog";
import { ShortcutsDialog } from "@/components/ShortcutsDialog";
import { TimeStrip } from "@/components/TimeStrip";
import { UserMenu } from "@/components/UserMenu";
import { ViewSwitch } from "@/components/ViewSwitch";
import { Wordmark } from "@/components/Wordmark";
import { plural } from "@/helpers";
import { useListKeys } from "@/hooks/useListKeys";
import { useNow } from "@/hooks/useNow";
import { useTrash } from "@/hooks/useTrash";
import { useView } from "@/hooks/useView";
import { addressesIn, isClearlyAddress, wordsIn } from "@/lib/address";
import { iconsBySite } from "@/lib/icons";
import { indexLinks, search, termsOf } from "@/lib/search";
import { groupByPeriod, savedOn } from "@/lib/time";

const NO_LINKS: Link[] = [];
const NO_CATEGORIES: Category[] = [];

export const ListPage = () => {
  const { id } = useParams();
  const linksQuery = useLinks();
  const categoriesQuery = useCategories();
  const links = linksQuery.data ?? NO_LINKS;
  const categories = categoriesQuery.data ?? NO_CATEGORIES;
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<"shortcuts" | "anywhere" | null>(null);
  const now = useNow();
  const trash = useTrash();

  const { view, toggle: changeView } = useView();
  const showShortcuts = useCallback(() => setDialog("shortcuts"), []);
  const showAnywhere = useCallback(() => setDialog("anywhere"), []);
  const closeDialog = useCallback(() => setDialog(null), []);
  useListKeys({ view, onView: changeView, onHelp: showShortcuts });

  const categoryId = id === undefined ? null : Number(id);
  const active = categories.find((c) => c.id === categoryId) ?? null;

  // The field answers every key at once; a long list may follow a beat later
  const asked = useDeferredValue(query);
  const terms = useMemo(() => termsOf(asked), [asked]);
  const index = useMemo(() => indexLinks(links, categories), [links, categories]);
  const everywhere = useMemo(() => search(index, terms), [index, terms]);
  const shown = useMemo(
    () => (categoryId === null ? everywhere : everywhere.filter((l) => l.categoryId === categoryId)),
    [everywhere, categoryId]
  );
  const icons = useMemo(() => iconsBySite(links), [links]);
  const groups = useMemo(() => groupByPeriod(shown, now), [shown, now]);
  const elsewhere = everywhere.length - shown.length;
  const searching = terms.length > 0;
  // Addresses that no link anywhere matches, or what may be some: "node.js"
  const unsaved = everywhere.length === 0 ? addressesIn(asked).length : 0;
  const toSave = unsaved > 0 && wordsIn(asked).every(isClearlyAddress);

  // Results start at the top, wherever the list was
  useEffect(() => {
    if (searching) window.scrollTo(0, 0);
  }, [searching, terms]);
  // In braces: scrollTo returns a promise in newer browsers, and React would
  // take that for the effect's cleanup
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [categoryId]);

  useEffect(() => {
    document.title = active ? `${active.name} – link-list` : "link-list";
  }, [active]);

  const loading = linksQuery.isPending || categoriesQuery.isPending;
  const failed = linksQuery.error ?? categoriesQuery.error;
  const missing = categoryId !== null && categoriesQuery.isSuccess && !active;
  const inScope = categoryId === null ? links.length : links.filter((l) => l.categoryId === categoryId).length;
  const oldest = shown.at(-1);

  const elsewhereLink = searching && elsewhere > 0 && (
    <RouterLink to="/" className={textLinkClass}>
      Show {plural(elsewhere)} in other categories
    </RouterLink>
  );

  const list = () => {
    if (loading) return <ListSkeleton view={view} />;
    if (failed) {
      return (
        <Notice title="Your links didn't load">
          <p>{failed.message}.</p>
          <button
            type="button"
            onClick={() => {
              linksQuery.refetch();
              categoriesQuery.refetch();
            }}
            className={`mt-4 ${textLinkClass}`}
          >
            Try again
          </button>
        </Notice>
      );
    }
    if (missing) {
      return (
        <Notice title="This category doesn't exist">
          It may have been deleted.{" "}
          <RouterLink to="/" className={textLinkClass}>
            Show all links
          </RouterLink>
        </Notice>
      );
    }
    if (links.length === 0) return <EmptyList />;
    if (shown.length === 0) {
      return searching ? (
        <Notice title={toSave ? "Not saved yet" : "Nothing found"}>
          <p className="wrap-anywhere">
            {toSave ? (
              <>
                Press Save to add {unsaved === 1 ? "this address" : `these ${unsaved} addresses`} to{" "}
                {active?.name ?? "your list"}.
              </>
            ) : (
              <>
                No link{active ? ` in ${active.name}` : ""} has “{asked.trim()}” in its title,
                address, category or month.
                {unsaved > 0 && " If it's an address, press Save to add it."}
              </>
            )}
          </p>
          <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
            {elsewhereLink}
            <button type="button" onClick={() => setQuery("")} className={textLinkClass}>
              Clear search
            </button>
          </p>
        </Notice>
      ) : (
        <Notice title={`Nothing in ${active?.name} yet`}>
          Paste a link while you're here and it's saved into {active?.name}. To bring in one you
          already have, move it from <RouterLink to="/" className={textLinkClass}>all links</RouterLink>.
        </Notice>
      );
    }

    return (
      <>
        {groups.length > 1 && <TimeStrip groups={groups} />}
        {groups.map((group) => (
          <Band
            key={group.period.key}
            group={group}
            view={view}
            icons={icons}
            categories={categories}
            showCategory={categoryId === null}
            terms={terms}
            onSite={setQuery}
            onDelete={trash.remove}
          />
        ))}
        <footer className={`depth-${groups.at(-1)!.period.depth} flex-1 bg-paper pb-24 text-ink-soft`}>
          <div className="page pt-5 md:pl-[calc(var(--margin)+2rem+var(--gutter))]">
            {searching ? (
              <p className="flex flex-wrap gap-x-6 gap-y-2">
                <span>
                  {shown.length} of {plural(inScope)}
                  {active ? ` in ${active.name}` : ""}
                </span>
                {elsewhereLink}
              </p>
            ) : (
              <p>
                {shown.length === 1
                  ? "That's the only link here."
                  : `That's all ${shown.length}. The oldest is from ${savedOn(oldest!.createdAt)}.`}
              </p>
            )}
          </div>
        </footer>
      </>
    );
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 h-[var(--bar)] bg-paper">
        <div className="page flex h-full items-center gap-3 sm:gap-5 md:gap-8">
          <Wordmark className="shrink-0 md:w-[var(--margin)]" />
          <Omnibar value={query} onChange={setQuery} category={active} found={shown.length} />
          <UserMenu onShortcuts={showShortcuts} onSaveAnywhere={showAnywhere} />
        </div>
      </header>
      <h1 className="sr-only">{active?.name ?? "All links"}</h1>
      <CategoryTabs categories={categories} links={links} active={active}>
        {links.length > 0 && <ViewSwitch view={view} onChange={changeView} />}
      </CategoryTabs>
      <main className="flex flex-1 flex-col">{list()}</main>

      {dialog === "shortcuts" && <ShortcutsDialog onClose={closeDialog} />}
      {dialog === "anywhere" && <SaveAnywhereDialog onClose={closeDialog} />}
    </div>
  );
};

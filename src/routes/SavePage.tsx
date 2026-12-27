import { useEffect, useMemo, useState } from "react";
import { Link as RouterLink } from "react-router";
import { addLinkVariables, useAddLink, useCategories, useLinks } from "@/api";
import { Favicon } from "@/components/Favicon";
import { textLinkClass } from "@/components/Notice";
import { Wordmark } from "@/components/Wordmark";
import { displayUrl, domainOf, normalizeUrl } from "@/helpers";
import { useFindSaved } from "@/hooks/useSaveLinks";
import { readShared } from "@/lib/bookmarklet";
import { iconsBySite } from "@/lib/icons";
import { savedOn } from "@/lib/time";
import { cn } from "@/lib/utils";

const fieldClass =
  "mt-1 h-12 w-full rounded-2xl bg-field px-4 text-base outline-none ring-1 ring-inset ring-rule placeholder:text-ink-soft focus:ring-2 focus:ring-link";

// Where the bookmarklet and a phone's share sheet lead. Any page could open
// this address, so nothing is saved until the button is pressed. It doesn't
// have the focus: a key pressed for another page shouldn't save a link here.
export const SavePage = () => {
  const [shared] = useState(() => readShared(window.location));
  const address = normalizeUrl(shared.url);
  const [title, setTitle] = useState(shared.title);
  const [category, setCategory] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const links = useLinks();
  const { data: categories = [] } = useCategories();
  const addLink = useAddLink();
  const saved = useFindSaved()(address ?? "");
  // Known when something from this site was saved before
  const icons = useMemo(() => iconsBySite(links.data ?? []), [links.data]);

  useEffect(() => {
    document.title = "Save a link – link-list";
  }, []);

  // The bookmarklet's window has done its job. In a tab this does nothing,
  // and the page says what to do next.
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => window.close(), 900);
    return () => clearTimeout(timer);
  }, [done]);

  const home = categories.find((c) => c.id === (saved?.categoryId ?? null));

  const save = async () => {
    if (!address) return;
    try {
      await addLink.mutateAsync(
        addLinkVariables({ url: address, category, title: title.trim() || null })
      );
      setDone(true);
    } catch {
      // Shown under the button
    }
  };

  const body = () => {
    if (!address) {
      return (
        <>
          <h1 className="condensed text-2xl font-extrabold leading-tight">No link to save</h1>
          <p className="mt-3 text-base text-ink-soft">
            This page was opened without a web address. Copy the one you want and paste it into{" "}
            <RouterLink to="/" className={textLinkClass}>your list</RouterLink>.
          </p>
        </>
      );
    }
    if (done || saved) {
      return (
        <div role="status">
          <h1 className="condensed text-2xl font-extrabold leading-tight">{done ? "Saved" : "Already saved"}</h1>
          <p className="mt-3 text-base text-ink-soft wrap-anywhere">
            {saved?.title ?? displayUrl(address)}
            {!done && saved && `, ${home ? `in ${home.name}, ` : ""}since ${savedOn(saved.createdAt)}`}
          </p>
          <p className="mt-6 text-base">
            <RouterLink to="/" className={textLinkClass}>See your list</RouterLink>
          </p>
        </div>
      );
    }
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <h1 className="condensed text-2xl font-extrabold leading-tight">Save this link</h1>
        <p className="mt-4 flex items-center gap-3 text-ink-soft">
          <Favicon domain={domainOf(address)} icon={icons.get(domainOf(address))} />
          <span className="min-w-0 truncate">{displayUrl(address)}</span>
        </p>
        <label className="mt-5 block font-semibold">
          Title
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={256}
            placeholder="The page's own title"
            className={cn(fieldClass, "font-normal")}
          />
        </label>
        {categories.length > 0 && (
          <fieldset className="mt-5">
            <legend className="font-semibold">Category</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {[{ id: null, name: "None" }, ...categories].map((c) => (
                <label
                  key={c.id ?? "none"}
                  className="flex h-10 cursor-pointer items-center rounded-xl bg-field px-4 ring-1 ring-inset ring-rule has-[:checked]:bg-ink has-[:checked]:font-semibold has-[:checked]:text-paper has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-link"
                >
                  <input
                    type="radio"
                    name="category"
                    checked={category === c.id}
                    onChange={() => setCategory(c.id)}
                    className="sr-only"
                  />
                  {c.name}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <button
          type="submit"
          disabled={addLink.isPending || links.isPending}
          className="mt-7 h-12 w-full rounded-2xl bg-link text-base font-semibold text-paper outline-offset-4 hover:brightness-110 disabled:opacity-60"
        >
          {addLink.isPending ? "Saving…" : "Save link"}
        </button>
        {addLink.isError && (
          <p role="alert" className="mt-3 text-danger">
            {addLink.error.message}
          </p>
        )}
      </form>
    );
  };

  return (
    <div className="water depth-0 flex min-h-dvh flex-col text-ink">
      <main className="mx-auto w-full max-w-lg px-6 py-8">
        <Wordmark />
        <div className="mt-8">{body()}</div>
      </main>
    </div>
  );
};

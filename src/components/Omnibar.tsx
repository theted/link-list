import { useEffect, useEffectEvent, useRef } from "react";
import { Link2, Search, X } from "lucide-react";
import type { Category } from "@/api";
import { isTyping } from "@/helpers";
import { focusFirstRow, openFirstRow } from "@/hooks/useListKeys";
import { useFindSaved, useSaveLinks } from "@/hooks/useSaveLinks";
import { addressesIn, isClearlyAddress, isPlainlyAddress, wordsIn } from "@/lib/address";
import { cn } from "@/lib/utils";

type Props = {
  value: string;
  onChange: (value: string) => void;
  // Where links are saved to: the category being viewed, if any
  category: Category | null;
  // How many links the search leaves
  found: number;
};

const actionClass =
  "h-10 shrink-0 rounded-xl px-4 font-semibold transition-[filter] hover:brightness-110 active:brightness-95";

// One field for the app's two jobs. Paste an address and it's saved; type
// anything else and the list below narrows to it.
export const Omnibar = ({ value, onChange, category, found }: Props) => {
  const input = useRef<HTMLInputElement>(null);
  // What the field holds by the time a save has been answered
  const current = useRef(value);
  useEffect(() => {
    current.current = value;
  }, [value]);

  const { save, moveHere, notice, clearNotice } = useSaveLinks(category, (text) => {
    // Unless something else has been typed by then
    if (!text || !current.current) onChange(text);
  });
  const findSaved = useFindSaved();

  // One address or several, as when some of those pasted couldn't be saved
  const addresses = addressesIn(value);
  const unsaved = addresses.filter((a) => !findSaved(a)).length;
  const canSave = unsaved > 0;
  // "node.js" may be a site or a search; with links found, it's a search
  const enterSaves = canSave && (wordsIn(value).every(isPlainlyAddress) || found === 0);

  const change = (text: string) => {
    clearNotice();
    onChange(text);
  };

  const saveAll = (addresses: string[]) => {
    current.current = "";
    onChange("");
    save(addresses);
  };

  // Pasting works anywhere on the page, not only in the field
  const paste = useEffectEvent((event: ClipboardEvent) => {
    const field = input.current;
    const here = event.target === field;
    if (!here && (isTyping(event.target) || document.querySelector("dialog[open]"))) return;
    // Pasted into other text, it's part of that text
    if (here && field && field.value && field.selectionEnd! - field.selectionStart! < field.value.length) return;

    const words = wordsIn(event.clipboardData?.getData("text") ?? "");
    const pasted = addressesIn(words.join(" "));
    if (pasted.length === 0) return;
    event.preventDefault();
    if (words.every(isClearlyAddress)) {
      saveAll(pasted);
    } else {
      // Perhaps an address: looked up, with a button to save it
      change(words.join(" "));
      field?.focus();
    }
  });
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => paste(event);
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, []);

  const Icon = addresses.length > 0 ? Link2 : Search;

  return (
    <form
      role="search"
      className="relative min-w-0 flex-1"
      onSubmit={(e) => {
        e.preventDefault();
        if (enterSaves) saveAll(addresses);
        else if (value.trim()) openFirstRow();
      }}
    >
      <label className="flex h-12 items-center gap-3 rounded-2xl bg-field pl-4 pr-1.5 ring-1 ring-inset ring-rule transition-shadow duration-150 focus-within:ring-2 focus-within:ring-link">
        <Icon
          className={cn(
            "size-5 shrink-0",
            addresses.length > 0 ? "text-link" : "text-ink-soft",
            // On a phone the address needs the room more
            canSave && "max-sm:hidden"
          )}
          aria-hidden
        />
        <span className="sr-only">Paste a link to save it, or type to find one</span>
        <input
          ref={input}
          id="omnibar"
          value={value}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              change("");
              input.current?.blur();
            }
            if (e.key === "ArrowDown") {
              e.preventDefault();
              focusFirstRow();
            }
          }}
          enterKeyHint={enterSaves ? "done" : "search"}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder={category ? `Paste into ${category.name}, or search it` : "Paste a link, or search"}
          aria-invalid={notice?.failed || undefined}
          aria-describedby={notice ? "omnibar-notice" : undefined}
          className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink-soft"
        />
        {!value && (
          <kbd className="mr-2.5 hidden rounded-md bg-ink/10 px-2 py-0.5 font-sans text-xs font-semibold text-ink-soft touch:hidden sm:block">
            /
          </kbd>
        )}
        {value && !enterSaves && (
          <span
            aria-live="polite"
            className={cn(
              "shrink-0 whitespace-nowrap text-xs tabular-nums text-ink-soft",
              canSave && "max-sm:hidden"
            )}
          >
            {found} found
          </span>
        )}
        {value && (
          <button
            type="button"
            aria-label="Clear"
            onClick={() => {
              change("");
              input.current?.focus();
            }}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-ink-soft hover:text-ink"
          >
            <X className="size-4.5" aria-hidden />
          </button>
        )}
        {canSave && (
          <button
            type="button"
            onClick={() => saveAll(addresses)}
            className={cn(actionClass, enterSaves ? "bg-link text-paper" : "bg-ink/10 text-ink")}
          >
            {unsaved > 1 ? `Save ${unsaved}` : "Save"}
          </button>
        )}
      </label>

      {notice && (
        <p
          id="omnibar-notice"
          role="alert"
          className={cn(
            "absolute inset-x-0 top-full z-10 mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl bg-paper px-4 py-3 shadow-[0_10px_30px_rgb(1_8_37/0.22)] ring-1 ring-rule",
            notice.failed && "text-danger"
          )}
        >
          <span className="min-w-0 wrap-anywhere">{notice.message}</span>
          {notice.move && (
            <button
              type="button"
              onClick={() => moveHere(notice.move!)}
              className="font-semibold underline decoration-link decoration-2 underline-offset-4"
            >
              Move it to {category?.name}
            </button>
          )}
        </p>
      )}
    </form>
  );
};

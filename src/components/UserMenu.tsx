import { useEffect, useRef, useState } from "react";
import { BookmarkPlus, Download, Keyboard, LogOut, type LucideIcon } from "lucide-react";
import { useCategories, useLinks } from "@/api";
import { useAuth } from "@/AuthProvider";
import { downloadBookmarks } from "@/lib/bookmarks";
import { cn } from "@/lib/utils";

type Props = { onShortcuts: () => void; onSaveAnywhere: () => void };

export const UserMenu = ({ onShortcuts, onSaveAnywhere }: Props) => {
  const { profile, signOut } = useAuth();
  const { data: links = [] } = useLinks();
  const { data: categories = [] } = useCategories();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    ref.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!open) return;
    if (event.key === "Escape") {
      setOpen(false);
      button.current?.focus();
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const items = [...ref.current!.querySelectorAll<HTMLElement>("[role=menuitem]")];
    const at = items.indexOf(document.activeElement as HTMLElement);
    items[(at + step + items.length) % items.length]?.focus();
  };

  const items: { icon: LucideIcon; label: string; run: () => void; className?: string }[] = [
    { icon: BookmarkPlus, label: "Save from any page", run: onSaveAnywhere },
    { icon: Download, label: "Download as bookmarks", run: () => downloadBookmarks(links, categories) },
    { icon: Keyboard, label: "Keyboard shortcuts", run: onShortcuts, className: "touch:hidden" },
    { icon: LogOut, label: "Sign out", run: signOut },
  ];

  return (
    <div ref={ref} className="relative shrink-0" onKeyDown={onKeyDown}>
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account and tools"
        onClick={() => setOpen((o) => !o)}
        className="grid size-10 place-items-center overflow-hidden rounded-full bg-link/15 font-bold uppercase text-link"
      >
        {profile?.picture ? (
          <img src={profile.picture} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
        ) : (
          (profile?.given_name ?? profile?.name ?? profile?.email ?? "?")[0]
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Account and tools"
          className="menu-in absolute right-0 top-12 z-40 w-64 origin-top-right rounded-2xl bg-paper p-2 shadow-[0_16px_44px_rgb(1_8_37/0.28)] ring-1 ring-rule"
        >
          {(profile?.name || profile?.email) && (
            <div className="px-3 pb-3 pt-2">
              <p className="truncate font-semibold">{profile.name}</p>
              <p className="truncate text-xs text-ink-soft">{profile.email}</p>
            </div>
          )}
          {items.map(({ icon: Icon, label, run, className }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                run();
              }}
              className={cn(
                "flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-field focus-visible:bg-field touch:h-11",
                className
              )}
            >
              <Icon className="size-4 text-ink-soft" aria-hidden />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

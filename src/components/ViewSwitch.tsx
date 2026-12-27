import { Images } from "lucide-react";
import type { View } from "@/hooks/useView";
import { cn } from "@/lib/utils";

type Props = { view: View; onChange: () => void };

// Pictures of the pages in place of the list. The server only starts to look
// for them once they're asked for.
export const ViewSwitch = ({ view, onChange }: Props) => (
  <button
    type="button"
    aria-pressed={view === "covers"}
    aria-label="Pictures"
    title={view === "covers" ? "Show the list (v)" : "Show each page's picture (v)"}
    onClick={onChange}
    className={cn(
      "flex h-9 shrink-0 items-center gap-2 rounded-lg px-2.5 font-semibold transition-colors max-sm:-mr-2.5 touch:h-11 touch:min-w-11 touch:justify-center sm:-mr-2.5",
      view === "covers" ? "bg-link/15 text-link" : "text-ink-soft hover:bg-ink/10 hover:text-ink"
    )}
  >
    <Images className="size-4.5" aria-hidden />
    <span className="max-sm:hidden">Pictures</span>
  </button>
);

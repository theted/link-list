import { forwardRef } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: LucideIcon;
  label: string;
  // The key that does the same, shown in the tooltip
  shortcut?: string;
};

export const iconButtonClass =
  "grid size-9 shrink-0 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-ink/10 hover:text-ink";

export const IconButton = forwardRef<HTMLButtonElement, Props>(
  ({ icon: Icon, label, shortcut, className, ...props }, ref) => (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={shortcut ? `${label} (${shortcut})` : label}
      className={cn(iconButtonClass, className)}
      {...props}
    >
      <Icon className="size-[1.125rem]" aria-hidden />
    </button>
  )
);

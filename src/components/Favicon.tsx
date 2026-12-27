import { useState } from "react";
import { cn } from "@/lib/utils";

type Props = { domain: string; className?: string };

// Six hues that stay apart from the link blue, so a letter still tells sites
// apart when they have no icon
const HUES = ["#0b7285", "#9c2f6f", "#8a5a00", "#2b7a3e", "#b23a2e", "#5b3fc4"];

const hueOf = (domain: string) => {
  let hash = 0;
  for (const char of domain) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return HUES[hash % HUES.length];
};

// A site's icon on a white tile, which keeps dark icons visible in deep
// water. The site's first letter shows until the icon arrives, or instead.
export const Favicon = ({ domain, className }: Props) => {
  const [state, setState] = useState<"loading" | "loaded" | "failed">("loading");
  const letter = domain[0] ?? "?";

  return (
    <span
      aria-hidden
      className={cn(
        "relative grid size-6 shrink-0 place-items-center overflow-hidden rounded-[7px] bg-white text-[0.8125rem] font-extrabold uppercase text-white",
        className
      )}
      style={state === "loaded" ? undefined : { background: hueOf(domain) }}
    >
      {state !== "loaded" && letter}
      {domain.includes(".") && state !== "failed" && (
        <img
          src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`}
          alt=""
          width={18}
          height={18}
          loading="lazy"
          onLoad={() => setState("loaded")}
          onError={() => setState("failed")}
          className={cn("absolute inset-[3px] size-[18px]", state !== "loaded" && "opacity-0")}
        />
      )}
    </span>
  );
};

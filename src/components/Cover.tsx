import { useState } from "react";
import { hueOf, siteName } from "@/lib/site";
import { cn } from "@/lib/utils";
import { Picture } from "./Picture";

type Props = { domain: string; picture?: string; pending?: boolean };

// The picture a page is shared with. It takes on the colour of the water the
// link lies in, and comes up from it when it's pointed at. A page without one
// has its site's name, sinking as the link gets older.
export const Cover = ({ domain, picture, pending }: Props) => {
  const [loaded, setLoaded] = useState(false);
  const name = siteName(domain);

  return (
    <span
      aria-hidden
      className={cn(
        "@container relative isolate block aspect-[40/21] overflow-hidden rounded-[10px] text-white",
        pending && "animate-pulse"
      )}
      style={{ background: hueOf(domain) }}
    >
      {!loaded && (
        <>
          <span
            className="display absolute inset-x-[7%] top-1/2 -translate-y-1/2 whitespace-nowrap leading-none"
            // As large as fits the name on one line
            style={{ fontSize: `${Math.min(24, 172 / Math.max(name.length, 1))}cqw` }}
          >
            {name}
          </span>
          <span className="sea" />
        </>
      )}
      {picture && (
        <Picture
          key={picture}
          src={picture}
          onLoad={() => setLoaded(true)}
          className="absolute inset-0 size-full object-cover transition-opacity duration-200"
        />
      )}
      {loaded && (
        <span className="absolute inset-0 bg-[#3f78d8] opacity-[var(--sunk)] mix-blend-multiply transition-opacity duration-300 group-focus-within:opacity-0 group-hover:opacity-0" />
      )}
    </span>
  );
};

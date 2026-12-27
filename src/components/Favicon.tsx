import { useState } from "react";
import { hueOf, siteName } from "@/lib/site";
import { cn } from "@/lib/utils";
import { Picture } from "./Picture";

type Props = {
  domain: string;
  // Where the site's icon is; not known until a link to it is saved
  icon?: string;
  className?: string;
};

const imageClass = "absolute inset-[3px] size-[18px] object-contain";

// A site's icon on a white tile, which keeps dark icons visible in deep
// water. Until it's in, or when the site has none, its initial floats there:
// the older the link, the higher the water.
export const Favicon = ({ domain, icon, className }: Props) => {
  // The last one that came in. It stays when the icon is to come from another
  // of the site's links, as after deleting the first, until that one is here.
  const [loaded, setLoaded] = useState<string | null>(null);

  return (
    <span
      aria-hidden
      className={cn(
        "condensed relative isolate grid size-6 shrink-0 place-items-center overflow-hidden rounded-[7px] text-[0.9375rem] font-extrabold uppercase leading-none text-white [color-scheme:light]",
        className
      )}
      style={{ background: loaded ? "#fff" : hueOf(domain) }}
    >
      {loaded ? (
        loaded !== icon && <img src={loaded} alt="" className={imageClass} />
      ) : (
        <>
          {siteName(domain)[0] ?? "?"}
          <span className="sea sea-small" />
        </>
      )}
      {icon && (
        <Picture
          key={icon}
          src={icon}
          onLoad={() => setLoaded(icon)}
          className={imageClass}
        />
      )}
    </span>
  );
};

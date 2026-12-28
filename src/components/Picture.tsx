import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

type Props = { src: string; className?: string; onLoad: () => void };

// The server answers empty-handed while it's still getting a picture, so it's
// asked again after these waits. By then it's there, or there is none.
const WAITS = [3000, 12_000];

// A picture that's only there once it has loaded; until then, and when it
// never does, what's drawn beneath it shows
export const Picture = ({ src, className, onLoad }: Props) => {
  const [tries, setTries] = useState(0);
  const [state, setState] = useState<"loading" | "loaded" | "failed">("loading");

  useEffect(() => {
    if (state !== "failed" || tries >= WAITS.length) return;
    const timer = setTimeout(() => {
      setTries(tries + 1);
      setState("loading");
    }, WAITS[tries]);
    return () => clearTimeout(timer);
  }, [state, tries]);

  if (state === "failed") return null;

  return (
    <img
      // Browsers ask only once per page for the same address
      src={tries === 0 ? src : `${src}&try=${tries}`}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      onLoad={() => {
        setState("loaded");
        onLoad();
      }}
      onError={() => setState("failed")}
      className={cn(className, state !== "loaded" && "opacity-0")}
    />
  );
};

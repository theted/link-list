import { useEffect, useRef, useState } from "react";
import type { Link } from "@/api";
import type { Group } from "@/lib/time";
import { cn, scrollBehavior } from "@/lib/utils";

const sectionOf = (key: string) => document.getElementById(`t-${key}`);

// The key of the period being read: the last one whose top has passed under
// the strip
const useCurrentPeriod = (keys: string[], strip: React.RefObject<HTMLElement | null>) => {
  const [current, setCurrent] = useState(keys[0]);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = (strip.current?.getBoundingClientRect().bottom ?? 0) + 8;
      const passed = keys.filter((key) => (sectionOf(key)?.getBoundingClientRect().top ?? Infinity) <= line);
      setCurrent(passed.at(-1) ?? keys[0]);
    };
    const onScroll = () => (frame ||= requestAnimationFrame(update));
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [keys, strip]);

  return current;
};

// All of the list at a glance: a segment per period in its own depth's
// colour, as wide as it has links. It's also how to get there.
export const TimeStrip = ({ groups }: { groups: Group<Link>[] }) => {
  const strip = useRef<HTMLElement>(null);
  const joined = groups.map((g) => g.period.key).join(" ");
  const [keys, setKeys] = useState<string[]>([]);
  useEffect(() => {
    setKeys(joined ? joined.split(" ") : []);
  }, [joined]);
  const current = useCurrentPeriod(keys, strip);

  // On phones the strip scrolls; keep the current period in view
  useEffect(() => {
    const segment = strip.current?.querySelector<HTMLElement>("[aria-current]");
    if (!strip.current || !segment) return;
    strip.current.scrollTo({
      left: segment.offsetLeft - strip.current.clientWidth / 2 + segment.clientWidth / 2,
      behavior: scrollBehavior(),
    });
  }, [current]);

  return (
    <nav
      ref={strip}
      aria-label="Jump to a time"
      className="sticky top-[var(--bar)] z-20 flex overflow-x-auto [scrollbar-width:none]"
    >
      {groups.map(({ period, items }) => (
        <button
          key={period.key}
          type="button"
          aria-current={period.key === current || undefined}
          title={`${period.label}${period.year ? ` ${period.year}` : ""}: ${items.length === 1 ? "1 link" : `${items.length} links`}`}
          onClick={() => sectionOf(period.key)?.scrollIntoView({ behavior: scrollBehavior() })}
          style={{ flexGrow: items.length }}
          className={cn(
            `depth-${period.depth} group/seg flex h-[var(--strip)] min-w-fit shrink-0 basis-0 items-center gap-1.5 bg-paper px-3 text-xs text-ink-soft transition-colors hover:text-ink focus-visible:-outline-offset-2 max-sm:min-w-14 max-sm:justify-center`,
            period.key === current && "font-semibold text-ink"
          )}
        >
          <span
            className={cn(
              "underline decoration-transparent decoration-[3px] underline-offset-[5px] transition-colors",
              period.key === current && "decoration-link"
            )}
          >
            {period.short}
          </span>
          {period.year && <span className="tabular-nums">{period.year}</span>}
        </button>
      ))}
    </nav>
  );
};

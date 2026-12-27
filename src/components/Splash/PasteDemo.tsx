import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Link2, Search } from "lucide-react";
import { Favicon } from "@/components/Favicon";
import { Marked } from "@/components/Marked";
import { cn } from "@/lib/utils";

type Item = { url: string; title: string; domain: string };

const PASTED: Item[] = [
  {
    url: "react.dev/learn",
    title: "Quick Start – React",
    domain: "react.dev",
  },
  {
    url: "developer.mozilla.org/en-US/docs/Web/CSS/text-decoration-thickness",
    title: "text-decoration-thickness – CSS",
    domain: "developer.mozilla.org",
  },
];

// What was already there, further down
const OLDER: { label: string; depth: string; items: Item[] }[] = [
  {
    label: "November",
    depth: "depth-3",
    items: [
      { url: "2", title: "Laws of UX", domain: "lawsofux.com" },
      { url: "3", title: "Choose Boring Technology", domain: "mcfunley.com" },
    ],
  },
  {
    label: "March",
    depth: "depth-6",
    items: [
      { url: "4", title: "A Friendly Introduction to Spring Physics", domain: "joshwcomeau.com" },
      { url: "5", title: "Every Layout", domain: "every-layout.dev" },
    ],
  },
];

const SEARCH = "friendly";
const FOUND = "4";

type Cursor = { x: number; y: number; pressed: boolean; visible: boolean };
type Row = Item & { resolved: boolean };

// How the act ends, for those who'd rather not see it move
const SETTLED: Row[] = [...PASTED].reverse().map((item) => ({ ...item, resolved: true }));

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const collapse = {
  initial: { opacity: 0, height: 0 },
  animate: { opacity: 1, height: "auto" },
  exit: { opacity: 0, height: 0 },
  transition: { type: "spring", stiffness: 420, damping: 40 },
} as const;

// The app's two jobs, acted out once: links are pasted and get their titles
// at the surface, then one word brings an old link back from the deep
export const PasteDemo = () => {
  const reduceMotion = useReducedMotion();
  const panel = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState("");
  const [query, setQuery] = useState("");
  const [today, setToday] = useState<Row[]>([]);
  const [visited, setVisited] = useState(false);
  const [cursor, setCursor] = useState<Cursor>({ x: 0, y: 0, pressed: false, visible: false });

  useEffect(() => {
    if (reduceMotion) return;

    let cancelled = false;

    const run = async () => {
      // Park the cursor, still invisible, where it will later appear from
      const parked = panel.current?.getBoundingClientRect();
      if (parked) setCursor((c) => ({ ...c, x: parked.width - 48, y: parked.height - 32 }));

      await wait(1300);
      for (const item of PASTED) {
        if (cancelled) return;
        // A paste lands all at once
        setTyped(item.url);
        await wait(420);
        if (cancelled) return;
        setTyped("");
        setToday((rows) => [{ ...item, resolved: false }, ...rows]);
        await wait(750);
        if (cancelled) return;
        setToday((rows) =>
          rows.map((row) => (row.url === item.url ? { ...row, resolved: true } : row))
        );
        await wait(700);
      }

      await wait(600);
      for (let i = 1; i <= SEARCH.length; i++) {
        if (cancelled) return;
        setQuery(SEARCH.slice(0, i));
        await wait(110);
      }

      // Then someone opens what was found, and it turns visited
      await wait(900);
      const box = panel.current?.getBoundingClientRect();
      const title = panel.current?.querySelector(`[data-item="${FOUND}"]`)?.getBoundingClientRect();
      if (cancelled || !box || !title) return;

      setCursor((c) => ({ ...c, visible: true }));
      await wait(250);
      setCursor((c) => ({ ...c, x: title.left - box.left + 90, y: title.top - box.top + 12 }));
      await wait(750);
      if (cancelled) return;
      setCursor((c) => ({ ...c, pressed: true }));
      setVisited(true);
      await wait(160);
      setCursor((c) => ({ ...c, pressed: false }));
      await wait(900);
      if (cancelled) return;
      setCursor((c) => ({ ...c, visible: false }));
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [reduceMotion]);

  // From the third letter on there's something to go by
  const terms = query.length > 2 ? [query] : [];
  const matches = (item: Item) => terms.every((t) => item.title.toLowerCase().includes(t));
  const bands = [
    { label: "Today", depth: "depth-0", items: reduceMotion ? SETTLED : today },
    ...OLDER.map((band) => ({
      ...band,
      items: band.items.map((item): Row => ({ ...item, resolved: true })),
    })),
  ].map((band) => ({ ...band, items: band.items.filter(matches) }));

  const Icon = typed ? Link2 : Search;

  return (
    <div
      ref={panel}
      aria-hidden
      className="relative flex h-[27.5rem] w-full max-w-xl select-none flex-col overflow-hidden rounded-[28px] shadow-[0_50px_100px_-30px_rgb(1_3_18/0.9)]"
    >
      <div className="flex h-[4.5rem] shrink-0 items-center gap-3 bg-surface px-6">
        <Icon className="size-5 shrink-0 text-link" />
        <span className="min-w-0 flex-1 truncate text-base">
          {typed || query || <span className="text-ink-soft">Paste a link, or search</span>}
          <span className="ml-px inline-block h-5 w-[2px] translate-y-1 animate-pulse bg-link" />
        </span>
      </div>

      <AnimatePresence initial={false}>
        {bands
          .filter((band) => band.items.length > 0 || (band.label === "Today" && terms.length === 0))
          .map((band) => (
            <motion.div
              key={band.label}
              {...collapse}
              className={cn(band.depth, "shrink-0 overflow-hidden bg-paper text-ink last:grow")}
            >
              <div className="grid min-h-[7rem] grid-cols-[6.5rem_minmax(0,1fr)] px-6 py-4">
                <p className="condensed text-lg font-extrabold leading-7 tracking-[-0.02em]">{band.label}</p>
                <ul>
                  <AnimatePresence initial={false}>
                    {band.items.map((row) => (
                      <motion.li key={row.url} {...collapse} className="overflow-hidden">
                        <span data-item={row.url} className="flex h-9 items-center gap-3">
                          <Favicon domain={row.domain} />
                          <span
                            className={cn(
                              "truncate transition-colors duration-500",
                              !row.resolved
                                ? "text-ink-soft"
                                : visited && row.url === FOUND
                                  ? "font-semibold text-visited"
                                  : "font-semibold text-link"
                            )}
                          >
                            <Marked text={row.resolved ? row.title : row.url} terms={terms} />
                          </span>
                        </span>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              </div>
            </motion.div>
          ))}
      </AnimatePresence>

      <motion.svg
        viewBox="0 0 24 24"
        className="pointer-events-none absolute left-0 top-0 size-6 drop-shadow-[0_2px_4px_rgb(1_3_18/0.5)]"
        initial={false}
        animate={{
          x: cursor.x,
          y: cursor.y,
          opacity: cursor.visible ? 1 : 0,
          scale: cursor.pressed ? 0.82 : 1,
        }}
        transition={{
          x: { type: "spring", stiffness: 120, damping: 20 },
          y: { type: "spring", stiffness: 120, damping: 20 },
          opacity: { duration: 0.2 },
          scale: { duration: 0.12 },
        }}
      >
        <path
          d="M5 3l14 8.2-6.1 1.4-3.4 5.6L5 3z"
          className="fill-white stroke-[#010312]"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
      </motion.svg>
    </div>
  );
};

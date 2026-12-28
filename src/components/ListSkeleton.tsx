import type { View } from "@/hooks/useView";
import { coversClass } from "./Band";

// The list's shape while it loads: the bands, with nothing in them yet
export const ListSkeleton = ({ view }: { view: View }) => (
  <div role="status" aria-label="Loading your links" className="flex flex-1 flex-col">
    <div aria-hidden className="h-[var(--strip)] depth-0 bg-paper" />
    {[
      [58, 44, 66],
      [51, 62, 39, 55],
      [47, 60, 52],
    ].map((widths, depth) => (
      <div key={depth} className={`depth-${depth} bg-paper last:flex-1`}>
        <div className="page md:grid md:grid-cols-[var(--margin)_minmax(0,1fr)] md:gap-x-8">
          <div className="pt-5 md:py-8">
            <span className="block h-6 w-28 animate-pulse rounded-md bg-rule" />
          </div>
          {view === "covers" ? (
            <ul className={`${coversClass} py-7`}>
              {widths.slice(0, 3).map((width) => (
                <li key={width} className="p-2">
                  <span className="block aspect-[40/21] animate-pulse rounded-[10px] bg-rule" />
                  <span className="mt-3 block h-4 animate-pulse rounded-sm bg-rule" style={{ width: `${width}%` }} />
                </li>
              ))}
            </ul>
          ) : (
            <ul className="space-y-5 py-6">
              {widths.map((width) => (
                <li key={width} className="flex items-center gap-4">
                  <span className="size-6 animate-pulse rounded-[7px] bg-rule" />
                  <span className="h-4 animate-pulse rounded-sm bg-rule" style={{ width: `${width}%` }} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    ))}
  </div>
);

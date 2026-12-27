import { Dialog } from "./Dialog";

const KEYS: [string[], string][] = [
  [["Ctrl V"], "Save the copied link, from anywhere on the page"],
  [["/"], "Go to the field, to paste or search"],
  [["Enter"], "Open the first link found, or the one you're on"],
  [["↓", "↑"], "Move through the links (j and k work too)"],
  [["e"], "Rename the link"],
  [["m"], "Move it to a category"],
  [["c"], "Copy its address"],
  [["Delete"], "Delete it"],
  [["v"], "Show pictures of the pages, or the list again"],
  [["Esc"], "Clear the search"],
];

export const ShortcutsDialog = ({ onClose }: { onClose: () => void }) => (
  <Dialog title="Keyboard shortcuts" onClose={onClose}>
    <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-5 gap-y-3">
      {KEYS.map(([keys, what]) => (
        <div key={what} className="contents">
          <dt className="flex gap-1">
            {keys.map((key) => (
              <kbd key={key} className="rounded-md bg-ink/10 px-2 py-0.5 font-sans text-xs font-semibold">
                {key}
              </kbd>
            ))}
          </dt>
          <dd className="text-ink-soft">{what}</dd>
        </div>
      ))}
    </dl>
  </Dialog>
);

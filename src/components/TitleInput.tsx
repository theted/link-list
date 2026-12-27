import { useRef } from "react";

type Props = {
  title: string | null;
  // Called once: the title, or null when nothing should change, and whether
  // a key ended it. If so the focus is still here, and needs a place to go.
  onDone: (title: string | null, byKey: boolean) => void;
};

// Enter saves, and with the field empty asks for the page's own title again,
// even when there was none. Leaving the field only saves a change.
export const TitleInput = ({ title, onDone }: Props) => {
  // Enter and Escape remove the field, and its blur on the way out mustn't
  // answer a second time
  const done = useRef(false);

  const finish = (value: string | null, submitted: boolean, byKey = submitted) => {
    if (done.current) return;
    done.current = true;
    const next = value?.trim() ?? null;
    const unchanged = next === null || (next === (title ?? "") && (next !== "" || !submitted));
    onDone(unchanged ? null : next, byKey);
  };

  return (
    <input
      autoFocus
      defaultValue={title ?? ""}
      placeholder="Leave empty for the page's own title"
      maxLength={256}
      aria-label="Link title"
      onFocus={(e) => e.currentTarget.select()}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== "Escape") return;
        // Or the rest of the keypress lands on what gets the focus next
        e.preventDefault();
        if (e.key === "Enter") finish(e.currentTarget.value, true);
        else finish(null, false, true);
      }}
      onBlur={(e) => finish(e.currentTarget.value, false)}
      className="relative z-10 -my-0.5 -ml-2 w-full rounded-md bg-surface px-2 py-0.5 text-base font-semibold text-ink outline-none ring-2 ring-link"
    />
  );
};

import { forwardRef } from "react";
import type { Category } from "@/api";

type Props = {
  value: number | null;
  categories: Category[];
  onChange: (id: number | null) => void;
  className?: string;
};

// The system's own menu, which works the same with a keyboard or a thumb.
// It lies invisible over whatever it's put in.
export const MoveSelect = forwardRef<HTMLSelectElement, Props>(
  ({ value, categories, onChange }, ref) => (
    <select
      ref={ref}
      aria-label="Move to category"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
      className="absolute inset-0 size-full cursor-pointer bg-surface text-ink opacity-0"
    >
      <option value="">No category</option>
      {categories.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  )
);

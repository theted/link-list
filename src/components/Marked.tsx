import { memo } from "react";
import { pieces } from "@/lib/search";

// Text with the words searched for marked
export const Marked = memo(({ text, terms }: { text: string; terms: string[] }) =>
  terms.length === 0
    ? text
    : pieces(text, terms).map((piece, i) =>
        piece.hit ? (
          <mark key={i} className="mark">
            {piece.text}
          </mark>
        ) : (
          piece.text
        )
      )
);

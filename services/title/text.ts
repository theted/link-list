// Text on its way to being a title

// links.title is varchar(256)
const MAX_TITLE = 256;
// How much of a title is looked at, before entities and blanks are tidied away
const MAX_RAW_TITLE = 4096;

const entities: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  middot: "·",
  laquo: "«",
  raquo: "»",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
};

export const decodeEntities = (text: string) =>
  text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const point =
        code[1].toLowerCase() === "x"
          ? parseInt(code.slice(2), 16)
          : parseInt(code.slice(1), 10);
      try {
        return String.fromCodePoint(point);
      } catch {
        return match;
      }
    }
    return entities[code.toLowerCase()] ?? match;
  });

// Control characters (Postgres refuses NUL), halves of a surrogate pair, and
// the marks that reorder the text around them
const UNPRINTABLE = /[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/gu;

// A title as it's stored: one line, printable, and at most MAX_TITLE long
export const tidyTitle = (text: string) => {
  const line = text
    .slice(0, MAX_RAW_TITLE)
    .replace(/\s+/g, " ")
    .replace(UNPRINTABLE, "")
    .trim();
  return [...line].slice(0, MAX_TITLE).join("").trim() || null;
};

// The same for text from a page, where characters can be written as entities
export const cleanTitle = (text: unknown) =>
  typeof text === "string"
    ? tidyTitle(decodeEntities(text.trimStart().slice(0, MAX_RAW_TITLE)))
    : null;

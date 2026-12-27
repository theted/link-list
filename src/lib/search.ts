import type { Category, Link } from "@/api";
import { displayUrl } from "@/helpers";
import { dateWords } from "./time";

// Case and accents don't matter: "kottbullar" finds "Köttbullar"
const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const readable = (url: string) => {
  try {
    return decodeURI(displayUrl(url));
  } catch {
    return displayUrl(url);
  }
};

export type Entry = { link: Link; text: string; dates: string[] };

// Everything a link can be found by, folded once per list, not per keystroke
export const indexLinks = (links: Link[], categories: Category[]): Entry[] => {
  const names = new Map(categories.map((c) => [c.id, c.name]));
  return links.map((link) => ({
    link,
    text: fold(
      [link.title, readable(link.url), link.categoryId !== null && names.get(link.categoryId)]
        .filter(Boolean)
        .join("\n")
    ),
    dates: dateWords(link.createdAt),
  }));
};

// A pasted address is looked up the way addresses are shown
export const termsOf = (query: string) =>
  fold(readable(query.trim())).split(/\s+/).filter(Boolean);

// "oct" and "october" mean the month, "2025" the year
export const matchesDate = (dates: string[], term: string) =>
  term.length >= 3 && dates.some((d) => (/^\d/.test(d) ? d === term : d.startsWith(term)));

// Every word has to turn up somewhere, in any order: "json postgres" finds
// "PostgreSQL: Documentation: JSON Functions"
export const search = (entries: Entry[], terms: string[]) =>
  entries
    .filter(({ text, dates }) => terms.every((t) => text.includes(t) || matchesDate(dates, t)))
    .map(({ link }) => link);

export type Piece = { text: string; hit: boolean };

// Splits text into matching and other pieces. Folding can change a string's
// length, so every folded character remembers where it came from.
export const pieces = (text: string, terms: string[]): Piece[] => {
  if (terms.length === 0) return [{ text, hit: false }];

  let folded = "";
  const from: number[] = [];
  let at = 0;
  for (const char of text) {
    const f = fold(char);
    folded += f;
    for (let i = 0; i < f.length; i++) from.push(at);
    at += char.length;
  }
  from.push(text.length);

  const hits = new Array<boolean>(text.length).fill(false);
  for (const term of terms) {
    for (let i = folded.indexOf(term); i >= 0; i = folded.indexOf(term, i + term.length)) {
      hits.fill(true, from[i], from[i + term.length]);
    }
  }

  const out: Piece[] = [];
  for (let i = 0; i < text.length; i++) {
    const last = out.at(-1);
    if (last?.hit === hits[i]) last.text += text[i];
    else out.push({ text: text[i], hit: hits[i] });
  }
  return out;
};

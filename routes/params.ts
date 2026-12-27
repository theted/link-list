import { tidyTitle } from "../services/title";

// Ids are Postgres integers; anything else can't match a row, and asking
// the database about it would be an error
const MAX_ID = 2 ** 31 - 1;

export const parseId = (value: unknown) => {
  const id = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value;
  return typeof id === "number" && Number.isInteger(id) && id > 0 && id <= MAX_ID ? id : null;
};

// Returns a tidied category name, or null when it's empty or too long
export const parseName = (name: unknown) => {
  if (typeof name !== "string") return null;
  const tidied = tidyTitle(name);
  return tidied && tidied.length <= 64 ? tidied : null;
};

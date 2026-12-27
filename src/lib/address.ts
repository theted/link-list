import { normalizeUrl } from "@/helpers";

const ADDRESS =
  /^(https?:\/\/\S+|localhost(:\d+)?([/?#]\S*)?|(\d{1,3}\.){3}\d{1,3}(:\d+)?([/?#]\S*)?|([\p{L}\d-]+\.)+\p{L}{2,}(:\d+)?([/?#]\S*)?)$/iu;

// The field both saves and searches, so what's typed has to look like an
// address before it's treated as one. Returns the address to save, or null.
export const addressIn = (text: string) =>
  ADDRESS.test(text.trim()) ? normalizeUrl(text) : null;

// "node.js" could be a site or a search. With a scheme, "www.", a path or a
// port there's no doubt.
export const isPlainlyAddress = (text: string) =>
  /^(https?:\/\/|www\.)|^[^/\s]+(\/|:\d)/i.test(text.trim()) && addressIn(text) !== null;

// The addresses in pasted text, when it holds nothing else
export const addressesIn = (text: string) => {
  const parts = text.split(/\s+/).filter(Boolean);
  const found = parts.map(addressIn);
  return found.length > 0 && found.every((a) => a !== null) ? [...new Set(found)] : [];
};

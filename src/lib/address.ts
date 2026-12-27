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

// Endings that are rarely anything but a site's. "main.py", "README.md" and
// "Safari.app" end like sites too, so those endings aren't here.
const ENDINGS = new Set(
  (
    "com org net edu gov int info biz pro io dev ai co me tv fm xyz tech blog site online store shop " +
    "cloud page wiki news design art world social club space website digital media agency gg nu eu " +
    "ae ar au be bg br ca ch cl cn cz de dk ee es fi fr gr hk hr hu ie il it jp kr lt lu lv mx my ng " +
    "nl no nz pe ph pt ro ru se sg si sk th tr tw ua uk us vn za"
  ).split(" ")
);

// Names of things that people search for, though they read like sites
const NAMES = new Set(["asp.net", "ado.net", "vb.net", "ml.net", "java.net", "java.io", "socket.io"]);

// Pasting saves at once, so it takes more: "node.js" and "main.ts:42" could be
// addresses, but whoever pastes them is more likely looking for something
export const isClearlyAddress = (text: string) => {
  const trimmed = text.trim().toLowerCase();
  if (addressIn(trimmed) === null) return false;
  if (/^(https?:\/\/|www\.)|^[^/]+\//.test(trimmed)) return true;
  const host = trimmed.split(/[:?#]/)[0];
  if (host === "localhost" || /^[\d.]+:\d/.test(trimmed)) return true;
  return !NAMES.has(host) && ENDINGS.has(host.slice(host.lastIndexOf(".") + 1));
};

export const wordsIn = (text: string) => text.split(/\s+/).filter(Boolean);

// The addresses in pasted text, when it holds nothing else
export const addressesIn = (text: string) => {
  const found = wordsIn(text).map(addressIn);
  return found.length > 0 && found.every((a) => a !== null) ? [...new Set(found)] : [];
};

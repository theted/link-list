// What a site is called, for drawing something in its place

// Addresses where people and projects have sites of their own under a name
const HOSTS = new Set([
  "github.io",
  "gitlab.io",
  "pages.dev",
  "workers.dev",
  "netlify.app",
  "vercel.app",
  "web.app",
  "fly.dev",
  "herokuapp.com",
  "blogspot.com",
  "wordpress.com",
  "substack.com",
  "tumblr.com",
  "medium.com",
]);

// Second halves of endings such as "co.uk" and "com.au"
const SECOND = new Set(["co", "com", "net", "org", "edu", "gov", "ac", "or", "ne", "go"]);

// "docs.python.org" is python, "news.bbc.co.uk" is bbc, "ann.github.io" is ann
export const siteName = (domain: string) => {
  const labels = domain.split(":")[0].split(".").filter(Boolean);
  if (labels.length < 2 || labels.every((l) => /^\d+$/.test(l))) return domain;

  const [last, second] = [labels.at(-1)!, labels.at(-2)!];
  const twoPart =
    HOSTS.has(`${second}.${last}`) || (last.length === 2 && SECOND.has(second));
  return labels.at(twoPart && labels.length > 2 ? -3 : -2)!;
};

// Deep enough for white letters, and apart from the link blue
const HUES = [
  "#0b7285",
  "#9c2f6f",
  "#8a5a00",
  "#2b7a3e",
  "#b23a2e",
  "#5b3fc4",
  "#a3385a",
  "#1c6b62",
  "#7a4a8c",
  "#a04a12",
  "#4a6512",
  "#46568c",
];

export const hueOf = (domain: string) => {
  let hash = 0;
  for (const char of siteName(domain)) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return HUES[hash % HUES.length];
};

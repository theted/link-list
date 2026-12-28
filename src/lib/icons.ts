import { type Link, pictureUrl } from "@/api";
import { domainOf } from "@/helpers";

// Which icon each site is shown with. All of a site's links share the first
// one's, so it's fetched once.
export const iconsBySite = (links: Link[]) => {
  const first = new Map<string, Link>();
  for (const link of links) {
    if (!link.pictureKey) continue;
    const domain = domainOf(link.url);
    const other = first.get(domain);
    if (!other || link.id < other.id) first.set(domain, link);
  }
  return new Map([...first].map(([domain, link]) => [domain, pictureUrl(link, "icon")]));
};

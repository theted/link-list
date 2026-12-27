import { isIP } from "node:net";

// The server fetches whatever people save, so it mustn't be pointed at
// itself, its neighbours on the box, or the cloud's metadata service
const PRIVATE_V4: [string, number][] = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3], // multicast and reserved
];

const v4 = (ip: string) =>
  ip.split(".").reduce((n, part) => n * 256 + Number(part), 0);

const isPrivateV4 = (ip: string) =>
  PRIVATE_V4.some(
    ([base, bits]) => v4(ip) >>> (32 - bits) === v4(base) >>> (32 - bits)
  );

// An IPv6 address as its 16 bytes, or null if it isn't one. Handles "::"
// and a dotted IPv4 tail, and drops a zone id ("fe80::1%eth0").
const v6Bytes = (ip: string): number[] | null => {
  let text = ip.split("%")[0].toLowerCase();
  const tail = /(\d+\.\d+\.\d+\.\d+)$/.exec(text);
  if (tail) {
    if (isIP(tail[1]) !== 4) return null;
    const n = v4(tail[1]);
    text =
      text.slice(0, -tail[1].length) +
      `${(n >>> 16).toString(16)}:${(n & 0xffff).toString(16)}`;
  }
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const groups = (part: string) => (part ? part.split(":") : []);
  const head = groups(halves[0]);
  const rest = halves.length === 2 ? groups(halves[1]) : [];
  const fill = 8 - head.length - rest.length;
  if (halves.length === 2 ? fill < 1 : fill !== 0) return null;
  const all = [...head, ...Array(halves.length === 2 ? fill : 0).fill("0"), ...rest];
  const bytes: number[] = [];
  for (const g of all) {
    if (!/^[\da-f]{1,4}$/.test(g)) return null;
    const n = parseInt(g, 16);
    bytes.push(n >> 8, n & 0xff);
  }
  return bytes.length === 16 ? bytes : null;
};

// Anything that isn't a plain public address counts as private, including
// IPv6 forms that carry an IPv4 address (mapped, NAT64, 6to4, compatible)
export const isPrivateAddress = (ip: string): boolean => {
  const host = ip.replace(/^\[|\]$/g, "");
  if (isIP(host) === 4) return isPrivateV4(host);
  const b = isIP(host) === 6 ? v6Bytes(host) : null;
  if (!b) return true;

  const embedded = (at: number) => isPrivateV4(b.slice(at, at + 4).join("."));
  const zeros = (from: number, to: number) => b.slice(from, to).every((x) => x === 0);

  // ::/96: "::", "::1" and the deprecated IPv4-compatible form
  if (zeros(0, 12)) return true;
  // ::ffff:0:0/96, IPv4-mapped (dotted or hex, they're the same bytes)
  if (zeros(0, 10) && b[10] === 0xff && b[11] === 0xff) return embedded(12);
  // ::ffff:0:0:0/96, IPv4-translated (SIIT)
  if (zeros(0, 8) && b[8] === 0xff && b[9] === 0xff && zeros(10, 12)) return embedded(12);
  // 64:ff9b::/96, NAT64
  if (b[0] === 0 && b[1] === 0x64 && b[2] === 0xff && b[3] === 0x9b && zeros(4, 12)) {
    return embedded(12);
  }
  // Of the rest only 2000::/3 is handed out for public use, which leaves out
  // unique local, link-local, multicast and the discard and NAT64 ranges
  if (b[0] >> 5 !== 1) return true;
  // 2002::/16, 6to4
  if (b[0] === 0x20 && b[1] === 0x02) return embedded(2);
  // 2001::/23 (Teredo, ORCHID and other special uses), 2001:db8::/32 documentation
  if (b[0] === 0x20 && b[1] === 0x01) {
    return b[2] < 2 || (b[2] === 0x0d && b[3] === 0xb8);
  }
  // 3fff::/20, documentation
  return b[0] === 0x3f && b[1] === 0xff && b[2] < 0x10;
};

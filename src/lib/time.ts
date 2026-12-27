// Links are grouped by when they were saved, and a group's depth is its age:
// today floats at the surface, and older links lie deeper (index.css has the
// colours of each depth)

export type Period = {
  key: string;
  // "November"; the year only when it isn't this one
  label: string;
  year: string | null;
  // For the narrow timeline: "Nov"
  short: string;
  depth: number;
};

const DAY = 86_400_000;

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("en-GB", options);
  return (date: Date) => formatter.format(date);
};
const monthName = format({ month: "long" });
const monthShort = format({ month: "short" });
const timeOfDay = format({ hour: "2-digit", minute: "2-digit" });
const weekday = format({ weekday: "long" });
const dayMonth = format({ day: "numeric", month: "short" });
const full = format({ weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
const day = format({ day: "numeric", month: "long", year: "numeric" });

// Whole days between two dates on the calendar, whatever the clocks did
const daysBetween = (from: Date, to: Date) =>
  Math.round(
    (Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) -
      Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) /
      DAY
  );

const depthOfMonth = (monthsAgo: number) => {
  if (monthsAgo <= 2) return 2 + Math.max(0, monthsAgo);
  if (monthsAgo < 6) return 5;
  if (monthsAgo < 12) return 6;
  return monthsAgo < 24 ? 7 : 8;
};

export const periodOf = (date: Date, now: Date): Period => {
  const days = daysBetween(date, now);
  if (days <= 0) return { key: "today", label: "Today", year: null, short: "Today", depth: 0 };
  if (days < 7) return { key: "week", label: "Past week", year: null, short: "Week", depth: 1 };

  const monthsAgo =
    (now.getFullYear() - date.getFullYear()) * 12 + now.getMonth() - date.getMonth();
  const sameYear = date.getFullYear() === now.getFullYear();
  return {
    key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
    label: monthName(date),
    year: sameYear ? null : String(date.getFullYear()),
    short: monthShort(date),
    depth: depthOfMonth(monthsAgo),
  };
};

export type Group<T> = { period: Period; items: T[] };

// Expects items newest first, and keeps them in that order
export const groupByPeriod = <T extends { createdAt: string }>(items: T[], now: Date) => {
  const groups: Group<T>[] = [];
  for (const item of items) {
    const period = periodOf(new Date(item.createdAt), now);
    const last = groups.at(-1);
    if (last?.period.key === period.key) last.items.push(item);
    else groups.push({ period, items: [item] });
  }
  return groups;
};

// Says no more than the group's heading leaves open: the time today, the
// weekday this week, and the date further back
export const savedAt = (iso: string, period: Period) => {
  const date = new Date(iso);
  if (period.key === "today") return timeOfDay(date);
  if (period.key === "week") return weekday(date);
  return dayMonth(date);
};

export const savedAtFull = (iso: string) => full(new Date(iso));
export const savedOn = (iso: string) => day(new Date(iso));

// The words a link's date can be found by
export const dateWords = (iso: string) => {
  const date = new Date(iso);
  return [monthName(date).toLowerCase(), String(date.getFullYear())];
};

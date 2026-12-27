import { isIPv6 } from "node:net";
import type { NextFunction, Request, Response } from "express";

type Options = {
  // Requests allowed per key in each window
  max: number;
  windowMs: number;
  // Who is asking; requests with the same key share an allowance
  key: (req: Request, res: Response) => string;
  message: string;
  now?: () => number;
};

// Counts requests in memory, which is enough for one server process. Each
// key's window starts at its first request.
export const rateLimit = ({ max, windowMs, key, message, now = Date.now }: Options) => {
  const windows = new Map<string, { count: number; endsAt: number }>();
  let sweepAt = 0;

  return (req: Request, res: Response, next: NextFunction) => {
    const time = now();

    // Forget finished windows, or every visitor would stay in memory
    if (time >= sweepAt) {
      for (const [k, w] of windows) if (w.endsAt <= time) windows.delete(k);
      sweepAt = time + windowMs;
    }

    const id = key(req, res);
    let current = windows.get(id);
    if (!current || current.endsAt <= time) {
      current = { count: 0, endsAt: time + windowMs };
      windows.set(id, current);
    }

    if (++current.count > max) {
      res.setHeader("Retry-After", Math.ceil((current.endsAt - time) / 1000));
      return res.status(429).json({ message });
    }
    next();
  };
};

// Someone with IPv6 usually has a whole /64 to pick addresses from
export const byAddress = (req: Request) => {
  const ip = req.ip ?? "unknown";
  if (!isIPv6(ip) || ip.includes(".")) return ip;
  const [head, tail] = ip.split("::");
  const groups = head.split(":").filter(Boolean);
  if (tail !== undefined) while (groups.length < 4) groups.push("0");
  return groups.slice(0, 4).join(":");
};

export const byUser = (_req: Request, res: Response) => String(res.locals.user.id);

import { createHash } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

// index.html carries one small inline script (the colours of the first
// frame). Its hash lets it run without allowing inline scripts in general.
export const inlineScriptHashes = (html: string) =>
  [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
    ([, code]) => `'sha256-${createHash("sha256").update(code).digest("base64")}'`
  );

// What the page may load: itself, Google's sign-in button and site icons,
// profile pictures, and the visit counter's image
export const contentSecurityPolicy = (html: string) =>
  Object.entries({
    "default-src": ["'self'"],
    "script-src": ["'self'", ...inlineScriptHashes(html), "https://accounts.google.com/gsi/client"],
    // Google's button brings its own stylesheet and inline styles
    "style-src": ["'self'", "'unsafe-inline'", "https://accounts.google.com/gsi/style"],
    "img-src": [
      "'self'",
      "data:",
      "https://www.google.com/s2/favicons",
      "https://*.gstatic.com",
      "https://*.googleusercontent.com",
      "https://visits.sundbergsolutions.se",
    ],
    "connect-src": ["'self'", "https://accounts.google.com/gsi/"],
    "frame-src": ["https://accounts.google.com/gsi/"],
    "object-src": ["'none'"],
    "base-uri": ["'none'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  })
    .map(([name, sources]) => `${name} ${sources.join(" ")}`)
    .join("; ");

export const securityHeaders = (html: string) => {
  const csp = contentSecurityPolicy(html);

  return (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader("Content-Security-Policy", csp);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    // The visit counter needs the origin, and nothing needs more
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    // Google's sign-in window has to be able to answer the page that opened it
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
    next();
  };
};

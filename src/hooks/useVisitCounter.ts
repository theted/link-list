import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/AuthProvider";

const PIXEL = "https://visits.sundbergsolutions.se/v.gif?s=link-list";

// The page's views so far and the path counted last. They belong to the page,
// not to a component: the routes that call the hook replace each other
let views = 0;
let counted: string | null = null;

// Counts a view on the shared visit counter for each route. Only the first
// view sends document.referrer: it stays the same through client-side
// navigation, so sending it again would count one referral per page. Views
// count only on link-list.sundbergsolutions.se.
export const useVisitCounter = () => {
  const { pathname } = useLocation();
  const { signedIn } = useAuth();
  // Signed in, /login redirects to / at once; count only where that lands
  const redirecting = signedIn && pathname === "/login";

  useEffect(() => {
    if (redirecting || pathname === counted) return;
    counted = pathname;
    views += 1;
    const referrer =
      views === 1 ? `&r=${encodeURIComponent(document.referrer)}` : "";
    // Chromium fetches an image URL only once per page, whatever its cache
    // headers say, so each view needs its own URL. The counter ignores n
    new Image().src = `${PIXEL}${referrer}&n=${views}`;
  }, [pathname, redirecting]);
};

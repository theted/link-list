import { useEffect, useState } from "react";

const today = () => new Date().toDateString();

// The time the list is grouped by. It moves on when the page is looked at
// again on a later day, so yesterday's links don't stay under "Today".
export const useNow = () => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const check = () => setNow((then) => (then.toDateString() === today() ? then : new Date()));
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    const timer = setInterval(check, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
      clearInterval(timer);
    };
  }, []);

  return now;
};

import { useEffect, useRef, useState } from "react";
import { bookmarklet } from "@/lib/bookmarklet";
import { Dialog } from "./Dialog";

// React won't render a javascript: address, rightly, so it's set by hand
export const BookmarkletButton = () => {
  const ref = useRef<HTMLAnchorElement>(null);
  const [clicked, setClicked] = useState(false);

  useEffect(() => {
    ref.current?.setAttribute("href", bookmarklet(window.location.origin));
  }, []);

  return (
    <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-2">
      <a
        ref={ref}
        draggable
        onClick={(e) => {
          e.preventDefault();
          setClicked(true);
        }}
        className="inline-flex h-11 cursor-grab items-center rounded-xl bg-link px-5 font-semibold text-paper active:cursor-grabbing"
      >
        Save to link-list
      </a>
      <span role="status" className="text-ink-soft">
        {clicked && "Drag it to the bookmarks bar; it works from there."}
      </span>
    </span>
  );
};

export const SaveAnywhereDialog = ({ onClose }: { onClose: () => void }) => (
  <Dialog title="Save from any page" onClose={onClose}>
    <div className="space-y-6">
      <div>
        <p className="mb-3 text-base">
          Drag this button to your bookmarks bar. Press it on a page you want to keep, and a small
          window saves the page under its own title.
        </p>
        <BookmarkletButton />
      </div>
      <p className="text-base">
        On an Android phone, add link-list to your home screen from Chrome's menu. It then shows up
        when you share a page.
      </p>
    </div>
  </Dialog>
);

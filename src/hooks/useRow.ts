import { useRef, useState } from "react";
import type { Category, Link } from "@/api";
import { useLinkActions } from "./useLinkActions";
import { focusNextTo } from "./useListKeys";

// What a link in the list can do, however it's shown: the state of its row,
// and the keys it answers to when its title has the focus
export const useRow = (link: Link, categories: Category[], onDelete: (link: Link) => void) => {
  const { rename, move, copy } = useLinkActions(link, categories);
  const [editing, setEditing] = useState(false);
  // Touch screens have no hover to show the actions on
  const [open, setOpen] = useState(false);
  const row = useRef<HTMLLIElement>(null);
  const title = useRef<HTMLAnchorElement>(null);
  const select = useRef<HTMLSelectElement>(null);

  const edit = () => setEditing(true);

  const remove = () => {
    if (row.current?.contains(document.activeElement)) focusNextTo(row.current);
    onDelete(link);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.target !== title.current || event.ctrlKey || event.metaKey || event.altKey) return;
    // One press, one link: the focus moves on, and a held key would follow it
    if (event.repeat) return;
    const action = {
      e: edit,
      m: () => {
        select.current?.focus();
        // Not every browser opens a select from code; focused, a key does it
        select.current?.showPicker?.();
      },
      c: copy,
      Delete: remove,
    }[event.key];
    if (!action || link.pending) return;
    event.preventDefault();
    action();
  };

  return {
    refs: { row, title, select },
    editing,
    setEditing,
    open,
    setOpen,
    edit,
    rename,
    move,
    copy,
    remove,
    onKeyDown,
  };
};

export type Row = Omit<ReturnType<typeof useRow>, "refs">;

import { useCallback, useState } from "react";
import {
  addLinkVariables,
  type Category,
  type Link,
  useAddLink,
  useCategories,
  useDeleteLink,
  useHighlightLink,
  useLinks,
  useUpdateLink,
} from "@/api";
import { useToast } from "@/components/Toasts";
import { linkKey, plural } from "@/helpers";
import { attempt } from "@/lib/attempt";
import { savedOn } from "@/lib/time";
import { scrollBehavior } from "@/lib/utils";

// More than this in one paste is likelier a slip than a wish
const MAX_AT_ONCE = 50;

export type Notice = {
  message: string;
  // A link that was already saved, and could be brought into this category
  move?: Link;
  failed?: boolean;
};

export const useFindSaved = () => {
  const { data: links = [] } = useLinks();
  return useCallback(
    (address: string) => {
      const key = linkKey(address);
      return links.find((l) => !l.pending && linkKey(l.url) === key);
    },
    [links]
  );
};

// Saves addresses into a category (null for none). A link that's already
// there isn't saved twice: the notice says where it is instead.
export const useSaveLinks = (category: Category | null, putBack: (text: string) => void) => {
  const toast = useToast();
  const addLink = useAddLink();
  const updateLink = useUpdateLink();
  const deleteLink = useDeleteLink();
  const highlight = useHighlightLink();
  const findSaved = useFindSaved();
  const { data: categories = [] } = useCategories();
  const [notice, setNotice] = useState<Notice | null>(null);

  const into = category ? ` to ${category.name}` : "";

  // What the server refuses to delete stays in the list
  const unsave = async (links: Link[]) => {
    const failed = await attempt(links, deleteLink.mutateAsync);
    if (failed.length === 0) return;
    toast({
      lasting: true,
      message: `${plural(failed.length)} couldn't be removed again: ${failed[0].error.message}`,
      action: { label: "Try again", run: () => unsave(failed.map((f) => f.item)) },
    });
  };

  const save = async (addresses: string[]) => {
    setNotice(null);

    if (addresses.length > MAX_AT_ONCE) {
      setNotice({ message: `Paste at most ${MAX_AT_ONCE} links at a time.`, failed: true });
      return;
    }

    const fresh = addresses.filter((a) => !findSaved(a));
    const known = addresses.length - fresh.length;

    if (addresses.length === 1 && known === 1) {
      const saved = findSaved(addresses[0])!;
      const home = categories.find((c) => c.id === saved.categoryId);
      setNotice({
        message: `Already saved${home ? ` in ${home.name}` : ""}, ${savedOn(saved.createdAt)}.`,
        move: category && saved.categoryId !== category.id ? saved : undefined,
      });
      highlight(saved.id);
      putBack(addresses[0]);
      return;
    }

    window.scrollTo({ top: 0, behavior: scrollBehavior() });

    const saved: Link[] = [];
    const failed = await attempt(fresh, async (url) => {
      const link = addLinkVariables({ url, category: category?.id ?? null });
      saved.push(await addLink.mutateAsync(link));
    });

    if (failed.length > 0) {
      setNotice({
        message:
          fresh.length === 1
            ? failed[0].error.message
            : `${plural(failed.length)} couldn't be saved: ${failed[0].error.message}`,
        failed: true,
      });
      putBack(failed.map((f) => f.item).join(" "));
    }

    if (saved.length > 0 || known > 0) {
      const already = known > 0 ? `${saved.length > 0 ? ". " : ""}${plural(known)} already here` : "";
      toast({
        message: `${saved.length > 0 ? `Saved ${plural(saved.length)}${into}` : ""}${already}`,
        action:
          saved.length > 0
            ? { label: "Undo", run: () => unsave(saved) }
            : undefined,
      });
    }
  };

  const moveHere = (link: Link) => {
    setNotice(null);
    putBack("");
    updateLink.mutate(
      { id: link.id, category: category?.id ?? null },
      { onError: (err) => setNotice({ message: `Couldn't move the link: ${err.message}`, failed: true }) }
    );
    highlight(link.id);
  };

  return { save, moveHere, notice, clearNotice: () => setNotice(null) };
};

import { type Category, type Link, useUpdateLink } from "@/api";
import { useToast } from "@/components/Toasts";

// What can be changed about a saved link, each with its message and its way
// back. As promises: a row that has left the page gets no callbacks.
export const useLinkActions = (link: Link, categories: Category[]) => {
  const toast = useToast();
  const { mutateAsync: update } = useUpdateLink();

  const failed = (what: string) => (err: Error) =>
    toast({ message: `Couldn't ${what} the link: ${err.message}` });

  // An empty title asks for the page's own title again
  const rename = (title: string) =>
    update({ id: link.id, title }).then((saved) => {
      if (!title && !saved.title) {
        toast({ message: "That page didn't give a title, so it shows its address" });
      }
    }, failed("rename"));

  const moveTo = (category: number | null) => update({ id: link.id, category }).catch(failed("move"));

  const move = (to: number | null) => {
    const from = link.categoryId;
    if (to === from) return;
    const target = categories.find((c) => c.id === to);
    moveTo(to);
    toast({
      message: target ? `Moved to ${target.name}` : "Removed from its category",
      action: { label: "Undo", run: () => moveTo(from) },
    });
  };

  const copy = () =>
    navigator.clipboard.writeText(link.url).then(
      () => toast({ message: "Address copied" }),
      () => toast({ message: "The browser didn't allow copying" })
    );

  return { rename, move, copy };
};

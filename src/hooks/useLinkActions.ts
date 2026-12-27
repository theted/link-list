import { addLinkVariables, type Category, type Link, useAddLink, useDeleteLink, useUpdateLink } from "@/api";
import { useToast } from "@/components/Toasts";

// What can be done to a saved link, each with its message and its way back
export const useLinkActions = (link: Link, categories: Category[]) => {
  const toast = useToast();
  const addLink = useAddLink();
  const updateLink = useUpdateLink();
  const deleteLink = useDeleteLink();

  const failed = (what: string) => (err: Error) =>
    toast({ message: `Couldn't ${what} the link: ${err.message}` });

  // An empty title asks for the page's own title again
  const rename = (title: string) =>
    updateLink.mutate(
      { id: link.id, title },
      {
        onSuccess: (saved) => {
          if (!title && !saved.title) {
            toast({ message: "That page didn't give a title, so it shows its address" });
          }
        },
        onError: failed("rename"),
      }
    );

  const move = (to: number | null) => {
    const from = link.categoryId;
    if (to === from) return;
    const target = categories.find((c) => c.id === to);
    updateLink.mutate({ id: link.id, category: to }, { onError: failed("move") });
    toast({
      message: target ? `Moved to ${target.name}` : "Removed from its category",
      action: { label: "Undo", run: () => updateLink.mutate({ id: link.id, category: from }) },
    });
  };

  const remove = () => {
    deleteLink.mutate(link, { onError: failed("delete") });
    toast({
      message: "Link deleted",
      action: {
        label: "Undo",
        // Back where it was, date included
        run: () =>
          addLink
            .mutateAsync(
              addLinkVariables({
                url: link.url,
                title: link.title,
                category: link.categoryId,
                createdAt: link.createdAt,
              })
            )
            .catch(failed("restore")),
      },
    });
  };

  const copy = () =>
    navigator.clipboard.writeText(link.url).then(
      () => toast({ message: "Address copied" }),
      () => toast({ message: "The browser didn't allow copying" })
    );

  return { rename, move, remove, copy };
};

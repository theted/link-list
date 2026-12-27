import { useEffect, useState } from "react";
import { addLinkVariables, useAddLink, useDeleteLink } from "@/api";
import { useToast } from "@/components/Toasts";
import { createTrash } from "@/lib/trash";

// One for the whole list, so deletes that follow each other are undone together
export const useTrash = () => {
  const toast = useToast();
  const { mutateAsync: remove } = useDeleteLink();
  const { mutateAsync: add } = useAddLink();
  const [trash] = useState(() =>
    createTrash(
      {
        remove,
        // Back where it was, date included
        putBack: ({ url, title, categoryId, createdAt }) =>
          add(addLinkVariables({ url, title, category: categoryId, createdAt })),
      },
      toast
    )
  );

  // Links on their way back are nowhere else until they get there
  useEffect(() => {
    const onLeave = (event: BeforeUnloadEvent) => {
      if (trash.wouldLose()) event.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [trash]);

  return trash;
};

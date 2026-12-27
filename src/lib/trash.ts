import type { Link } from "@/api";
import type { ShowToast } from "@/components/Toasts";
import { plural } from "@/helpers";
import { attempt } from "./attempt";

type Deleted = {
  link: Link;
  // False when the server refused, and the link never left
  gone: Promise<boolean>;
};

type Server = {
  remove: (link: Link) => Promise<unknown>;
  putBack: (link: Link) => Promise<unknown>;
};

// Deletes links, and holds on to them for as long as that can be undone. One
// message offers back everything it says is deleted, however fast it went.
export const createTrash = (server: Server, toast: ShowToast) => {
  let deleted: Deleted[] = [];
  let refused: Error[] = [];
  // Links whose undo failed. They exist nowhere else, so they stay until
  // they're back, or someone closes the message.
  let stranded: Deleted[] = [];
  let returning = 0;

  const putBack = async (items: Deleted[]) => {
    returning += items.length;
    const failed = await attempt(items, async ({ link, gone }) => {
      if (await gone) await server.putBack(link);
    });
    returning -= items.length;
    if (failed.length === 0) return;

    stranded = [...stranded, ...failed.map((f) => f.item)];
    toast({
      key: "stranded",
      lasting: true,
      message: `${plural(stranded.length)} couldn't be put back: ${failed[0].error.message}`,
      action: {
        label: "Try again",
        run: () => {
          const again = stranded;
          stranded = [];
          return putBack(again);
        },
      },
      onClose: () => {
        stranded = [];
      },
    });
  };

  const tell = () => {
    const count = deleted.length;
    const parts = [
      count > 0 && (count === 1 ? "Link deleted" : `${plural(count)} deleted`),
      refused.length > 0 && `${plural(refused.length)} couldn't be deleted: ${refused[0].message}`,
    ];
    const forget = () => {
      deleted = [];
      refused = [];
    };
    toast({
      key: "deleted",
      message: parts.filter(Boolean).join(". "),
      action:
        count > 0
          ? {
              label: "Undo",
              run: () => {
                const items = deleted;
                forget();
                return putBack(items);
              },
            }
          : undefined,
      onClose: forget,
    });
  };

  const remove = (link: Link) => {
    const gone = server.remove(link).then(
      () => true,
      (error: Error) => {
        deleted = deleted.filter((d) => d.link !== link);
        refused = [...refused, error];
        tell();
        return false;
      }
    );
    deleted = [...deleted, { link, gone }];
    tell();
  };

  return { remove, wouldLose: () => stranded.length + returning > 0 };
};

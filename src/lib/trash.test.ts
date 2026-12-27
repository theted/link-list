import { describe, expect, it } from "vitest";
import type { Link } from "@/api";
import type { ShowToast } from "@/components/Toasts";
import { createTrash } from "./trash";

const link = (id: number): Link => ({
  id,
  url: `https://a.se/${id}`,
  title: `Link ${id}`,
  createdAt: "2026-10-14T12:00:00.000Z",
  categoryId: null,
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

// A server that can be told to refuse, and the messages as someone sees them
const setUp = () => {
  const refuse: Record<"remove" | "putBack", (link: Link) => boolean> = {
    remove: () => false,
    putBack: () => false,
  };
  const saved = new Set<number>();
  const toasts = new Map<string, Parameters<ShowToast>[0]>();
  const answer = async (no: boolean) => {
    if (no) throw new Error("Wait a minute");
  };
  const trash = createTrash(
    {
      remove: (l) => answer(refuse.remove(l)).then(() => saved.delete(l.id)),
      putBack: (l) => answer(refuse.putBack(l)).then(() => saved.add(l.id)),
    },
    (toast) => toasts.set(toast.key!, toast)
  );
  const add = (count: number) =>
    Array.from({ length: count }, (_, i) => {
      saved.add(i + 1);
      return link(i + 1);
    });
  const press = async (key: string) => {
    const toast = toasts.get(key)!;
    toasts.delete(key);
    toast.action!.run();
    await settle();
  };
  return { trash, refuse, saved, toasts, add, press };
};

describe("createTrash", () => {
  it("undoes every delete, however quickly they follow each other", async () => {
    const { trash, saved, toasts, add, press } = setUp();
    add(14).forEach(trash.remove);
    await settle();
    expect(saved.size).toBe(0);
    expect(toasts.get("deleted")).toMatchObject({ message: "14 links deleted" });

    await press("deleted");
    expect(saved.size).toBe(14);
    expect(toasts.size).toBe(0);
  });

  it("undoes only what its message says once the time for the others is up", async () => {
    const { trash, saved, toasts, add, press } = setUp();
    const [first, second] = add(2);
    trash.remove(first);
    toasts.get("deleted")!.onClose!();
    trash.remove(second);
    await settle();
    expect(toasts.get("deleted")).toMatchObject({ message: "Link deleted" });
    await press("deleted");
    expect([...saved]).toEqual([2]);
  });

  it("keeps links whose undo is refused until they are back", async () => {
    const { trash, refuse, saved, toasts, add, press } = setUp();
    add(6).forEach(trash.remove);
    await settle();
    refuse.putBack = (l) => l.id > 2;
    await press("deleted");
    expect([...saved].sort()).toEqual([1, 2]);
    expect(toasts.get("stranded")).toMatchObject({
      lasting: true,
      message: "4 links couldn't be put back: Wait a minute",
      action: { label: "Try again" },
    });
    expect(trash.wouldLose()).toBe(true);

    await press("stranded");
    expect(toasts.get("stranded")!.message).toMatch(/^4 links/);

    refuse.putBack = () => false;
    await press("stranded");
    expect(saved.size).toBe(6);
    expect(toasts.size).toBe(0);
    expect(trash.wouldLose()).toBe(false);
  });

  it("doesn't add a second copy of a link that was never deleted", async () => {
    const { trash, refuse, saved, toasts, add, press } = setUp();
    refuse.remove = (l) => l.id === 2;
    add(3).forEach(trash.remove);
    // Pressed before the server has answered
    await press("deleted");
    expect([...saved].sort()).toEqual([1, 2, 3]);
    expect(toasts.get("deleted")).toMatchObject({ message: "1 link couldn't be deleted: Wait a minute" });
    expect(toasts.get("deleted")!.action).toBeUndefined();
  });
});

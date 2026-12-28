import { useMemo, useState } from "react";
import { NavLink, useNavigate } from "react-router";
import { motion } from "motion/react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  type Category,
  type Link,
  useAddCategory,
  useDeleteCategory,
  useRenameCategory,
} from "@/api";
import { cn } from "@/lib/utils";
import { Count } from "./Count";
import { Dialog } from "./Dialog";
import { IconButton } from "./IconButton";
import { useToast } from "./Toasts";

const tabText = "condensed text-lg font-extrabold leading-9 tracking-[-0.02em] sm:text-xl";

type NameInputProps = {
  name?: string;
  label: string;
  onDone: (name: string | null) => void;
};

const NameInput = ({ name = "", label, onDone }: NameInputProps) => {
  const [value, setValue] = useState(name);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onDone(value.trim() || null);
      }}
    >
      <input
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        maxLength={64}
        size={Math.max(value.length, 12)}
        aria-label={label}
        placeholder={label}
        onKeyDown={(e) => e.key === "Escape" && onDone(null)}
        onBlur={() => onDone(value.trim() || null)}
        className={cn(tabText, "max-w-[70vw] rounded-lg bg-field px-2 outline-none ring-2 ring-link placeholder:font-semibold placeholder:text-ink-soft")}
      />
    </form>
  );
};

type Props = {
  categories: Category[];
  links: Link[];
  active: Category | null;
  // Stands at the end of the line
  children?: React.ReactNode;
};

// The categories, set like the headline they stand in for. The one being
// viewed is underlined, and can be renamed or deleted.
export const CategoryTabs = ({ categories, links, active, children }: Props) => {
  const navigate = useNavigate();
  const toast = useToast();
  const addCategory = useAddCategory();
  const renameCategory = useRenameCategory();
  const deleteCategory = useDeleteCategory();
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const counts = useMemo(() => {
    const counts = new Map<number | null, number>();
    for (const { categoryId } of links) counts.set(categoryId, (counts.get(categoryId) ?? 0) + 1);
    return counts;
  }, [links]);
  const inActive = active ? counts.get(active.id) ?? 0 : 0;

  const create = (name: string | null) => {
    setAdding(false);
    if (!name || addCategory.isPending) return;
    addCategory.mutate(name, {
      onSuccess: (category) => navigate(`/categories/${category.id}`),
      onError: (err) => toast({ message: `Couldn't add the category: ${err.message}` }),
    });
  };

  const rename = (name: string | null) => {
    setRenaming(false);
    if (!active || !name || name === active.name) return;
    renameCategory.mutate(
      { id: active.id, name },
      { onError: (err) => toast({ message: `Couldn't rename the category: ${err.message}` }) }
    );
  };

  const remove = () => {
    if (!active) return;
    deleteCategory.mutate(active.id, {
      onSuccess: () => {
        setConfirming(false);
        navigate("/");
        toast({ message: `Deleted ${active.name}` });
      },
      onError: (err) => toast({ message: `Couldn't delete the category: ${err.message}` }),
    });
  };

  const tabs = [
    { key: "all", to: "/", name: "All links", count: links.length, on: !active },
    ...categories.map((c) => ({
      key: String(c.id),
      to: `/categories/${c.id}`,
      name: c.name,
      count: counts.get(c.id) ?? 0,
      on: c.id === active?.id,
    })),
  ];

  return (
    <nav aria-label="Categories" className="page flex items-start gap-x-2 pb-4 pt-1 sm:gap-x-6 sm:pb-5">
      <ul className="-ml-4 flex min-w-0 flex-1 items-center gap-x-6 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:ml-0 sm:flex-wrap sm:gap-x-8 sm:overflow-visible sm:px-0">
        {tabs.map((tab) => (
          <li key={tab.key} className="flex max-w-full shrink-0 items-center">
            {tab.on && active && renaming ? (
              <NameInput name={active.name} label="Category name" onDone={rename} />
            ) : (
              <NavLink
                to={tab.to}
                end
                className={cn(
                  "flex min-w-0 max-w-[80vw] items-start gap-1 rounded-md transition-colors",
                  tab.on ? "text-ink" : "text-ink-soft hover:text-ink"
                )}
              >
                <span className={cn(tabText, "relative min-w-0")}>
                  <span className="block truncate">{tab.name}</span>
                  {tab.on && (
                    <motion.span
                      layoutId="category-underline"
                      transition={{ type: "spring", stiffness: 650, damping: 42 }}
                      className="absolute inset-x-0 -bottom-0.5 h-1 bg-link"
                    />
                  )}
                </span>
                <Count value={tab.count} className="mt-1 text-ink-soft" />
              </NavLink>
            )}
            {tab.on && active && !renaming && (
              <span className="-mr-2 ml-1 flex">
                <IconButton icon={Pencil} label="Rename category" onClick={() => setRenaming(true)} />
                <IconButton
                  icon={Trash2}
                  label="Delete category"
                  className="-ml-1 hover:text-danger"
                  onClick={() => setConfirming(true)}
                />
              </span>
            )}
          </li>
        ))}
        <li className="shrink-0">
          {adding ? (
            <NameInput label="New category" onDone={create} />
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="flex h-9 items-center gap-1.5 rounded-lg px-1 font-semibold text-ink-soft transition-colors hover:text-ink"
            >
              <Plus className="size-4" aria-hidden />
              New category
            </button>
          )}
        </li>
      </ul>
      {children}

      {confirming && active && (
        <Dialog title={`Delete ${active.name}?`} onClose={() => setConfirming(false)}>
          <p className="text-base">
            {inActive === 0
              ? "It has no links in it."
              : `Its ${inActive === 1 ? "link is" : `${inActive} links are`} deleted with it. This can't be undone. To keep a link, move it to another category first.`}
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="h-10 rounded-xl px-4 font-semibold hover:bg-ink/10"
            >
              Keep it
            </button>
            <button
              type="button"
              onClick={remove}
              disabled={deleteCategory.isPending}
              className="h-10 rounded-xl bg-danger px-4 font-semibold text-paper hover:brightness-110 disabled:opacity-60"
            >
              Delete category
            </button>
          </div>
        </Dialog>
      )}
    </nav>
  );
};

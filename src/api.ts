import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { API_URL } from "./constants";
import { getToken } from "./helpers";
import { UNAUTHORIZED_EVENT } from "./AuthProvider";

export type Link = {
  id: number;
  url: string;
  title: string | null;
  createdAt: string;
  categoryId: number | null;
  // Opens the link's icon and preview picture; there once it's saved
  pictureKey?: string;
  // Stable React key across the optimistic row and the saved one
  clientKey?: number;
  // When this browser added it, or pointed it out again, so the row glows
  addedAt?: number;
  pending?: boolean;
};

export type Category = { id: number; name: string; pending?: boolean };

const request = async <T>(url: string, init: RequestInit = {}): Promise<T> => {
  const res = await fetch(`${API_URL}/${url}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${getToken()}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });

  if (res.status === 401) {
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }

  if (!res.ok) {
    const { message } = await res.json().catch(() => ({}));
    throw new Error(message ?? `Request failed: ${res.status}`);
  }

  return res.json();
};

const send = <T>(method: string, url: string, data?: unknown) =>
  request<T>(url, {
    method,
    body: data === undefined ? undefined : JSON.stringify(data),
  });

// For an <img>, which can't send the session token. It's the link's id that's
// asked for, not its address, which would end up in the server's logs.
export const pictureUrl = ({ id, pictureKey }: Link, kind: "icon" | "cover") =>
  pictureKey && `${API_URL}/pictures/${id}/${kind}?key=${pictureKey}`;

const LINKS = ["links"];
const CATEGORIES = ["categories"];

export const useLinks = () =>
  useQuery({ queryKey: LINKS, queryFn: () => request<Link[]>("links") });

export const useCategories = () =>
  useQuery({
    queryKey: CATEGORIES,
    queryFn: () => request<Category[]>("categories"),
  });

const newestFirst = (links: Link[]) =>
  links.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

const tempId = () => -Date.now() - Math.random();

type NewLink = {
  url: string;
  category: number | null;
  title?: string | null;
  // Only when a deleted link is put back: when it was first saved
  createdAt?: string;
};

// Shows the link straight away, then swaps in the saved one with its title
export const useAddLink = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ url, category, title, createdAt }: NewLink & { key: number }) =>
      send<Link>("POST", "links", { url, category, title, createdAt }),
    onMutate: async ({ url, category, title, createdAt, key }) => {
      // Until the list has loaded there's nothing to add a row to, and
      // starting one here would pass for the whole list
      if (!queryClient.getQueryData(LINKS)) return;
      await queryClient.cancelQueries({ queryKey: LINKS });
      queryClient.setQueryData<Link[]>(LINKS, (old = []) =>
        newestFirst([
          {
            id: key,
            clientKey: key,
            url,
            title: title ?? null,
            categoryId: category,
            createdAt: createdAt ?? new Date().toISOString(),
            addedAt: Date.now(),
            pending: true,
          },
          ...old,
        ])
      );
    },
    onSuccess: (link, { key }) => {
      const rows = queryClient.getQueryData<Link[]>(LINKS);
      if (!rows?.some((l) => l.clientKey === key)) {
        // Saved before the list was in; a load under way may have missed it
        return queryClient.invalidateQueries({ queryKey: LINKS });
      }
      queryClient.setQueryData<Link[]>(
        LINKS,
        rows.map((l) =>
          l.clientKey === key ? { ...link, clientKey: key, addedAt: l.addedAt } : l
        )
      );
    },
    onError: (_err, { key }) => {
      queryClient.setQueryData<Link[]>(LINKS, (old) =>
        old?.filter((l) => l.clientKey !== key)
      );
    },
  });
};

export const addLinkVariables = (link: NewLink) => ({ ...link, key: tempId() });

// An empty title asks the server for the page's own title again
type LinkChanges = { title?: string | null; category?: number | null };

const isRefetch = ({ title }: LinkChanges) =>
  title !== undefined && !title?.trim();

export const useUpdateLink = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...changes }: LinkChanges & { id: number }) =>
      send<Link>("PATCH", `links/${id}`, changes),
    onMutate: async (changes) => {
      const { id, title, category } = changes;
      await queryClient.cancelQueries({ queryKey: LINKS });
      const before = queryClient.getQueryData<Link[]>(LINKS)?.find((l) => l.id === id);
      queryClient.setQueryData<Link[]>(LINKS, (old = []) =>
        old.map((l) =>
          l.id === id
            ? {
                ...l,
                // A refetch shows the row as loading until the title is in
                ...(title !== undefined &&
                  (isRefetch(changes) ? { pending: true } : { title: title!.trim() })),
                ...(category !== undefined && { categoryId: category }),
              }
            : l
        )
      );
      return { before };
    },
    onSuccess: (link, changes) => {
      // Renames and moves already show; only a refetched title is news
      if (!isRefetch(changes)) return;
      queryClient.setQueryData<Link[]>(LINKS, (old = []) =>
        old.map((l) =>
          l.id === link.id ? { ...l, title: link.title, pending: false } : l
        )
      );
    },
    // Only this link: others may have changed in the meantime
    onError: (_err, { id }, context) => {
      queryClient.setQueryData<Link[]>(LINKS, (old) =>
        old?.map((l) => (l.id === id && context?.before ? context.before : l))
      );
    },
  });
};

// Makes a saved link glow again, as when it was added
export const useHighlightLink = () => {
  const queryClient = useQueryClient();

  return (id: number) =>
    queryClient.setQueryData<Link[]>(LINKS, (old = []) =>
      old.map((l) => (l.id === id ? { ...l, addedAt: Date.now() } : l))
    );
};

export const useDeleteLink = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (link: Link) => send<Link>("DELETE", `links/${link.id}`),
    onMutate: async (link) => {
      await queryClient.cancelQueries({ queryKey: LINKS });
      queryClient.setQueryData<Link[]>(LINKS, (old) => old?.filter((l) => l.id !== link.id));
    },
    onError: (_err, link) => {
      queryClient.setQueryData<Link[]>(LINKS, (old) =>
        old && newestFirst([...old.filter((l) => l.id !== link.id), link])
      );
    },
  });
};

export const useAddCategory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (name: string) => send<Category>("POST", "categories", { name }),
    onSuccess: (category) => {
      queryClient.setQueryData<Category[]>(CATEGORIES, (old = []) => [
        ...old,
        category,
      ]);
    },
  });
};

export const useRenameCategory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, name }: { id: number; name: string }) =>
      send<Category>("PATCH", `categories/${id}`, { name }),
    onMutate: async ({ id, name }) => {
      await queryClient.cancelQueries({ queryKey: CATEGORIES });
      const previous = queryClient.getQueryData<Category[]>(CATEGORIES);
      queryClient.setQueryData<Category[]>(CATEGORIES, (old = []) =>
        old.map((c) => (c.id === id ? { ...c, name: name.trim() } : c))
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      queryClient.setQueryData(CATEGORIES, context?.previous);
    },
  });
};

export const useDeleteCategory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => send<Category>("DELETE", `categories/${id}`),
    onSuccess: (_category, id) => {
      queryClient.setQueryData<Category[]>(CATEGORIES, (old = []) =>
        old.filter((c) => c.id !== id)
      );
      queryClient.setQueryData<Link[]>(LINKS, (old = []) =>
        old.filter((l) => l.categoryId !== id)
      );
    },
  });
};

import { createContext, useCallback, useContext, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";

type Toast = {
  message: string;
  action?: { label: string; run: () => void };
  // Takes the place of the toast with the same key, and its time starts over
  key?: string;
  // Stays until it's answered or closed
  lasting?: boolean;
  // When it goes without its action having been used
  onClose?: () => void;
};

type Shown = Toast & { id: number };

export type ShowToast = (toast: Toast) => void;

const ToastContext = createContext<ShowToast>(() => {});

const DURATION = 6000;

export const ToastProvider = ({ children }: { children: React.ReactNode }) => {
  const [toasts, setToasts] = useState<Shown[]>([]);
  // The same list, for code that runs between renders
  const current = useRef<Shown[]>([]);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const nextId = useRef(0);

  const set = useCallback((next: Shown[]) => {
    current.current = next;
    setToasts(next);
  }, []);

  // Takes a toast away, and returns it if it was still there
  const take = useCallback(
    (id: number) => {
      clearTimeout(timers.current.get(id));
      timers.current.delete(id);
      const toast = current.current.find((t) => t.id === id);
      set(current.current.filter((t) => t.id !== id));
      return toast;
    },
    [set]
  );

  const show = useCallback<ShowToast>(
    (toast) => {
      const same = toast.key && current.current.find((t) => t.key === toast.key);
      const id = same ? same.id : ++nextId.current;
      const all = [{ ...toast, id }, ...current.current.filter((t) => t.id !== id)];
      set(all);
      // Three at most, except that nothing goes early while it can be undone
      for (const old of all.slice(3)) if (!old.action) take(old.id)?.onClose?.();

      clearTimeout(timers.current.get(id));
      if (!toast.lasting) {
        timers.current.set(id, setTimeout(() => take(id)?.onClose?.(), DURATION));
      }
    },
    [set, take]
  );

  return (
    <ToastContext value={show}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.12 } }}
              className="pointer-events-auto flex max-w-full items-center gap-3 rounded-2xl bg-ink py-2 pl-5 pr-2 text-sm text-paper shadow-[0_10px_34px_rgb(1_8_37/0.45)] ring-1 ring-paper/20"
            >
              <span className="min-w-0 py-1 pr-3 wrap-anywhere">{toast.message}</span>
              {toast.action && (
                <button
                  type="button"
                  onClick={() => take(toast.id)?.action?.run()}
                  className="h-9 shrink-0 rounded-xl px-3 font-semibold text-paper underline decoration-link decoration-2 underline-offset-4 transition-colors hover:bg-paper/10"
                >
                  {toast.action.label}
                </button>
              )}
              {toast.lasting && (
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => take(toast.id)?.onClose?.()}
                  className="grid size-9 shrink-0 place-items-center rounded-xl transition-colors hover:bg-paper/10"
                >
                  <X className="size-4" aria-hidden />
                </button>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => useContext(ToastContext);

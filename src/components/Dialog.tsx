import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { IconButton } from "./IconButton";

type Props = { title: string; onClose: () => void; children: React.ReactNode };

// The browser's own modal: it traps focus, closes on Escape and gives the
// focus back afterwards
export const Dialog = ({ title, onClose, children }: Props) => {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-3xl bg-paper p-0 text-sm text-ink backdrop:bg-[#010825]/60"
    >
      <div className="p-6 sm:p-8">
        <div className="-mr-2 -mt-2 mb-4 flex items-center justify-between gap-4">
          <h2 className="condensed text-xl font-extrabold tracking-[-0.02em]">{title}</h2>
          <IconButton icon={X} label="Close" onClick={onClose} />
        </div>
        {children}
      </div>
    </dialog>
  );
};

type Props = { title: string; children: React.ReactNode };

// Stands where the links would be: something went wrong, or nothing is there
export const Notice = ({ title, children }: Props) => (
  <section className="depth-1 band flex-1 bg-paper text-ink">
    <div className="page py-14 md:py-20">
      <h2 className="condensed text-2xl font-extrabold leading-tight tracking-[-0.025em]">{title}</h2>
      <div className="mt-3 max-w-[52ch] text-base text-ink-soft">{children}</div>
    </div>
  </section>
);

export const textLinkClass =
  "font-semibold text-link underline decoration-2 underline-offset-4";

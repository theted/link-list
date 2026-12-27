import { BookmarkletButton } from "./SaveAnywhereDialog";

// Before the first link: the empty water, how to put something in it, and
// what the colours will mean
export const EmptyList = () => (
  <section className="water depth-0 flex flex-1 flex-col text-ink">
    <div className="page relative flex-1 pb-24 pt-12 md:pt-20">
      <ul
        aria-hidden
        className="condensed absolute inset-y-0 right-[var(--gutter)] hidden flex-col justify-between py-12 text-right text-2xl font-extrabold tracking-[-0.025em] opacity-60 lg:flex"
      >
        <li>Today</li>
        <li>Last week</li>
        <li>Last month</li>
        <li>Long ago</li>
      </ul>
      <h2 className="display max-w-[12ch] text-balance text-[clamp(2.75rem,8vw,5rem)] leading-[0.98]">
        Paste your first link.
      </h2>
      <p className="mt-6 max-w-[46ch] text-base">
        Copy any web address and paste it here, anywhere on the page. It's saved under the page's
        own title. New links float at the top and sink as they get older, so how deep one lies
        tells you when you saved it.
      </p>
      <div className="mt-10 touch:hidden">
        <p className="mb-3 max-w-[46ch] text-base">
          Or save without coming here. Drag this to your bookmarks bar and press it on any page:
        </p>
        <BookmarkletButton />
      </div>
    </div>
  </section>
);

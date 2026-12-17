import Link from "next/link";
import { BRAND } from "@/lib/brand";

/** The swallow is the app's own sign. Tarot swaps it for its sun. Both are drawn in the theme's colours. */
const Emblem = () => (
  <>
    <svg aria-hidden className="size-[42px] shrink-0 [[data-theme=tarot]_&]:hidden"><use href="/emblems.svg#swallow" /></svg>
    <svg aria-hidden className="hidden size-[42px] shrink-0 [[data-theme=tarot]_&]:block"><use href="/emblems.svg#sun" /></svg>
  </>
);

export const Wordmark = ({ href = "/" }: { href?: string }) => (
  <Link href={href} className="press -ml-1 inline-flex h-11 items-center gap-2 px-1 text-ink">
    <Emblem />
    <span className="display text-[25px] leading-none!">{BRAND}</span>
  </Link>
);

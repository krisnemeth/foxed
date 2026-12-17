import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { FOX } from "@/lib/fox";

/** The app's own sign, in the theme's colours. On dark paper the outline is the light ink, so the shapes hold. */
const Fox = () => (
  <svg aria-hidden viewBox="4 4 92 92" className="size-[38px] shrink-0" stroke="var(--ink)" strokeWidth={4} strokeLinejoin="round" strokeLinecap="round">
    <path d={FOX.head} fill="var(--verb)" />
    <path d={FOX.ears} fill="var(--ink)" stroke="none" />
    <path d={FOX.pages} fill="var(--page)" />
    <path d={FOX.fold} fill="none" />
    <path d={FOX.nose} fill="var(--ink)" stroke="none" />
    {FOX.eyes.map(([x, y]) => <circle key={x} cx={x} cy={y} r={4.5} fill="var(--ink)" stroke="none" />)}
  </svg>
);

export const Wordmark = ({ href = "/" }: { href?: string }) => (
  <Link href={href} className="press -ml-1 inline-flex h-11 items-center gap-2 px-1 text-ink">
    <Fox />
    <span className="display text-[25px] leading-none!">{BRAND}</span>
  </Link>
);

import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { FOX, OWL } from "@/lib/origami";
import { cn } from "@/lib/utils";

const Animal = ({ art, className }: { art: string; className?: string }) =>
  <svg aria-hidden viewBox="3 1 58 62" className={cn("size-9 shrink-0", className)} dangerouslySetInnerHTML={{ __html: art }} />;

/** Drawn in the theme's own colours, and a little larger because the drawings have air around them. */
const Drawn = ({ id, className }: { id: string; className?: string }) =>
  <svg aria-hidden className={cn("size-9 shrink-0 scale-115", className)}><use href={`/emblems.svg#${id}`} /></svg>;

/** The fox is the app's sign. Four themes have their own: a swallow for Tattoo, a sun for Tarot, a chip for Micrographics, an owl for Night. */
export const Emblem = ({ className }: { className?: string }) => (
  <>
    <Animal art={FOX} className={cn("[[data-theme=night]_&]:hidden [[data-theme=tattoo]_&]:hidden [[data-theme=tarot]_&]:hidden [[data-theme=micro]_&]:hidden", className)} />
    <Animal art={OWL} className={cn("hidden [[data-theme=night]_&]:block", className)} />
    <Drawn id="swallow" className={cn("hidden [[data-theme=tattoo]_&]:block", className)} />
    <Drawn id="micro" className={cn("hidden scale-90 [[data-theme=micro]_&]:block", className)} />
    <Drawn id="sun" className={cn("hidden [[data-theme=tarot]_&]:block", className)} />
  </>
);

export const Wordmark = ({ href = "/" }: { href?: string }) => (
  <Link href={href} className="press -ml-1 inline-flex h-11 items-center gap-2 px-1 text-ink">
    <Emblem />
    <span className="display text-[25px] leading-none!">{BRAND}</span>
  </Link>
);

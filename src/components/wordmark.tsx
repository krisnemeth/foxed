import Link from "next/link";
import { BRAND } from "@/lib/brand";

export const Wordmark = ({ href = "/" }: { href?: string }) => (
  <Link href={href} className="press -ml-1 inline-flex h-11 items-center px-1 text-ink">
    <span className="display text-[25px] leading-none!">{BRAND}</span>
  </Link>
);

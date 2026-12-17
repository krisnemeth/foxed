"use client";
import { BookOpen, Highlighter, UserRound } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { applyTheme } from "@/lib/themes";
import { PILL, PILL_BAR, PILL_KEY } from "@/lib/pill";
import { Wordmark } from "./wordmark";

const TABS = [
  { href: "/library", label: "Library", colour: "var(--noun)", Icon: BookOpen },
  { href: "/words", label: "Words", colour: "var(--other)", Icon: Highlighter },
  { href: "/profile", label: "Profile", colour: "var(--adj)", Icon: UserRound },
] as const;

export function AppNav() {
  const path = usePathname();
  const still = useReducedMotion();
  // The status bar follows whatever is under it, which changes when an iPad is split or turned.
  useEffect(() => {
    const paint = () => applyTheme(document.documentElement.dataset.theme ?? "");
    const wide = matchMedia("(min-width: 48rem)");
    paint();
    wide.addEventListener("change", paint);
    return () => wide.removeEventListener("change", paint);
  }, []);
  return (
    <>
      <nav aria-label="Main" className={`fixed z-30 md:hidden ${PILL}`}>
        <div className={`${PILL_BAR} grid-cols-3`}>
          {TABS.map(({ href, label, colour, Icon }) => {
            const here = path === href;
            return (
              <Link key={href} href={href} aria-current={here ? "page" : undefined}
                className={`${PILL_KEY} aria-[current]:font-semibold`}>
                {here && <motion.span layoutId="tab" aria-hidden className="seg absolute inset-0 rounded-full" initial={false} style={{ backgroundColor: colour }} transition={still ? { duration: 0 } : { type: "spring", bounce: 0.15, duration: 0.4 }} />}
                <Icon className="relative size-[22px]" strokeWidth={here ? 2 : 1.75} />
                <span className="relative">{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
      <div data-top-bar className="hidden border-b-(length:--stroke) border-ink bg-page pt-safe md:block">
        <nav aria-label="Main" className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-10">
          <Wordmark href="/library" />
          <div className="flex gap-1">
            {TABS.map(({ href, label }) => (
              <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
                className="press inline-flex h-11 items-center rounded-full px-4 text-[15px] aria-[current]:bg-other aria-[current]:font-semibold">{label}</Link>
            ))}
          </div>
        </nav>
      </div>
    </>
  );
}

"use client";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { applyTheme, DEFAULT_THEME, savedTheme } from "@/lib/themes";
import { Wordmark } from "./wordmark";

const LINKS = [["words", "Words"], ["voices", "Voices"], ["papers", "Themes"], ["install", "Install"]] as const;

export function LandingNav() {
  const [open, setOpen] = useState(false);
  const [here, setHere] = useState("");

  // This page always wears the default theme. The reader's own comes back when they leave it.
  useEffect(() => {
    applyTheme(DEFAULT_THEME, "desk", 0, false);
    return () => applyTheme(savedTheme());
  }, []);
  useEffect(() => {
    // The section that crosses the middle of the window is the one being looked at.
    const o = new IntersectionObserver((all) => all.forEach((e) => setHere((h) => (e.isIntersecting ? e.target.id : h === e.target.id ? "" : h))), { rootMargin: "-50% 0px -50% 0px" });
    LINKS.forEach(([id]) => { const el = document.getElementById(id); if (el) o.observe(el); });
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [open]);

  const link = "press inline-flex h-11 items-center rounded-full px-4 text-[15px] font-medium aria-[current]:bg-other";
  return (
    <header className="sticky top-[calc(env(safe-area-inset-top)+12px)] z-40 mx-auto w-full max-w-[1240px] px-3 md:px-8">
      <div className="flex h-[60px] items-center justify-between gap-1 rounded-full border-(length:--stroke) border-ink bg-page rim-1.5 pl-4!">
        <Wordmark />
        <nav aria-label="On this page" className="hidden gap-1 md:flex">
          {LINKS.map(([id, name]) => <a key={id} href={`#${id}`} aria-current={here === id ? "true" : undefined} className={link}>{name}</a>)}
        </nav>
        <div className="flex items-center gap-1">
          <Link href="/auth/sign-in" className={`${link} max-md:hidden`}>Sign in</Link>
          <Link href="/auth/sign-up" className="press inline-flex h-11 items-center rounded-full bg-ink px-4 text-[15px] max-[359px]:px-3 max-[359px]:text-[13px] font-semibold whitespace-nowrap text-page md:px-5">Start learning</Link>
          <button type="button" aria-label={open ? "Close menu" : "Menu"} aria-expanded={open} aria-controls="landing-menu" onClick={() => setOpen(!open)} className="press grid size-11 shrink-0 place-items-center rounded-full max-[359px]:w-9 md:hidden">
            {open ? <X className="size-[22px]" strokeWidth={2} /> : <Menu className="size-[22px]" strokeWidth={2} />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="landing-menu" aria-label="Menu" className="absolute inset-x-3 top-[68px] grid gap-1 rounded-4xl border-(length:--stroke) border-ink bg-page rim-2 shadow-[0_12px_32px_rgb(0_0_0/.18)] md:hidden">
          {LINKS.map(([id, name]) => <a key={id} href={`#${id}`} onClick={() => setOpen(false)} className={`${link} h-12 px-5 text-[17px]`}>{name}</a>)}
          <Link href="/auth/sign-in" className={`${link} h-12 border-(length:--stroke) border-ink px-5 text-[17px]`}>Sign in</Link>
        </nav>
      )}
    </header>
  );
}

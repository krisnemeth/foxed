"use client";
import { Toaster as Sonner, type ToasterProps } from "sonner";

/** Colours come from the paper theme, so there's no separate light or dark setting. */
export const Toaster = (props: ToasterProps) => (
  <Sonner
    offset={{ top: "calc(env(safe-area-inset-top) + 16px)" }}
    mobileOffset={{ top: "calc(env(safe-area-inset-top) + 12px)" }}
    style={{
      "--normal-bg": "var(--page)", "--normal-text": "var(--ink)", "--normal-border": "var(--ink)", "--border-radius": "10px",
      fontFamily: "inherit",
    } as React.CSSProperties}
    toastOptions={{ style: { borderWidth: 1.5, fontSize: 15, boxShadow: "none" } }}
    {...props}
  />
);

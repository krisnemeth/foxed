"use client";
import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function RoundButton({ className, ...props }: ComponentProps<"button">) {
  return <button type="button" className={cn("round press grid size-11 shrink-0 place-items-center rounded-full border-(length:--stroke) border-ink bg-page text-ink", className)} {...props} />;
}

/**
 * `card` floats at the bottom and leaves the page in view, so it previews every change.
 * `sheet` takes nearly the whole height. On an iPad both are cards.
 */
export function Sheet({ open, onOpenChange, title, subtitle, kind = "sheet", leading, trailing, pinned, children }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; subtitle?: ReactNode; kind?: "card" | "sheet";
  /** replaces the close button, for a step back inside the sheet */
  leading?: ReactNode; trailing?: ReactNode;
  /** stays put above the scrolling part */
  pinned?: ReactNode; children: ReactNode;
}) {
  const card = kind === "card";
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className={cn("fixed inset-0 z-40 transition-opacity duration-300 data-ending-style:opacity-0 data-starting-style:opacity-0", !card && "bg-black/35")} />
        <Dialog.Popup
          className={cn(
            "cast fixed z-50 flex flex-col text-ink outline-none transition-[transform,opacity] duration-[380ms] ease-[cubic-bezier(.2,.85,.25,1)]",
            card
              ? "inset-x-2 bottom-[max(8px,calc(env(safe-area-inset-bottom)-18px))] max-h-[80dvh] data-ending-style:translate-y-[calc(100%+40px)] data-starting-style:translate-y-[calc(100%+40px)] md:inset-x-auto md:right-6 md:bottom-6 md:w-[392px]"
              : "inset-x-0 top-[calc(max(env(safe-area-inset-top),10px)+2px)] bottom-0 data-ending-style:translate-y-full data-starting-style:translate-y-full md:inset-x-0 md:top-auto md:bottom-[8dvh] md:mx-auto md:h-[min(920px,84dvh)] md:w-[600px] md:data-ending-style:translate-y-[112%] md:data-starting-style:translate-y-[112%]",
          )}
        >
          <div className={cn("framed flex min-h-0 flex-1 flex-col overflow-hidden border-ink bg-page", card ? "rounded-4xl border-(length:--stroke)" : "rounded-t-4xl border-t-(length:--stroke) [--foot-in:0px] md:rounded-4xl md:border-(length:--stroke) md:[--foot-in:var(--in)]")}>
          <div className="relative z-10 grid shrink-0 grid-cols-[44px_1fr_44px] items-center gap-2 rim-2.5">
            {leading ?? <Dialog.Close aria-label="Close" render={<RoundButton />}><X className="size-5" strokeWidth={1.75} /></Dialog.Close>}
            <div className={cn("min-w-0", card ? "pl-1" : "text-center")}>
              <Dialog.Title className="truncate text-[17px] leading-[22px] font-semibold tracking-[-0.01em]">{title}</Dialog.Title>
              {subtitle && <p className="text-[13px] leading-[18px] text-soft tabular-nums">{subtitle}</p>}
            </div>
            {trailing ?? <span />}
          </div>
          {pinned}
          <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain", !card && "pb-[calc(env(safe-area-inset-bottom)+20px)]")}>{children}</div>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

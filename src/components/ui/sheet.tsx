"use client";
import { Drawer } from "@base-ui/react/drawer";
import { X } from "lucide-react";
import { createContext, useContext, type ComponentProps, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/utils";

export function RoundButton({ className, ...props }: ComponentProps<"button">) {
  return <button type="button" className={cn("round press grid size-11 shrink-0 place-items-center rounded-full border-(length:--stroke) border-ink bg-page text-ink", className)} {...props} />;
}

/**
 * Where a book has its bar at the bottom, sheets open inside the book instead of over everything: they come up
 * from behind the bar, leave room for it, and it keeps working. Null where there is no bar.
 */
export const BarContext = createContext<RefObject<HTMLElement | null> | null>(null);
/** In the phone on the landing page: always laid out for a phone, whatever the size of the window. */
export const PhoneContext = createContext(false);

/**
 * `card` floats at the bottom and leaves the page in view, so it previews every change.
 * `sheet` takes nearly the whole height. On an iPad both are cards. Either can be swiped away downwards.
 */
export function Sheet({ open, onOpenChange, title, subtitle, kind = "sheet", side = "right", leading, trailing, pinned, children }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; subtitle?: ReactNode; kind?: "card" | "sheet";
  /** the corner a card takes on a desk; on the left it covers the clock it came from */
  side?: "left" | "right";
  /** replaces the close button, for a step back inside the sheet */
  leading?: ReactNode; trailing?: ReactNode;
  /** stays put above the scrolling part */
  pinned?: ReactNode; children: ReactNode;
}) {
  const card = kind === "card", bar = useContext(BarContext), phone = useContext(PhoneContext);
  const wide = (c: string) => !phone && c;
  const under = "data-ending-style:[transform:translateY(calc(100%+48px))] data-starting-style:[transform:translateY(calc(100%+48px))]";
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} modal={!bar} disablePointerDismissal={!!bar}>
      <Drawer.Portal container={bar ?? undefined}>
        <Drawer.Backdrop
          onClick={bar ? () => onOpenChange(false) : undefined}
          className={cn("fixed inset-0 z-40 opacity-[calc(1-var(--drawer-swipe-progress))] transition-opacity duration-[420ms] ease-[cubic-bezier(.32,.72,0,1)] data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:duration-0", !card && "bg-black/35")}
        />
        <Drawer.Viewport className="pointer-events-none fixed inset-0 z-50">
          <Drawer.Popup
            className={cn(
              "cast pointer-events-auto absolute flex flex-col text-ink outline-none [transform:translateY(var(--drawer-swipe-movement-y))] transition-transform duration-[460ms] ease-[cubic-bezier(.32,.72,0,1)] will-change-transform data-ending-style:duration-[calc(var(--drawer-swipe-strength)*380ms)] data-swiping:duration-0 data-swiping:select-none",
              under,
              // The bar's ends are 24 round and sit 8 inside: 32, the corner of the card around it.
              card && bar && "inset-x-2 bottom-[calc(var(--bar-foot)-8px)] mx-auto max-w-[464px]", card && bar && (phone ? "max-h-[84%]" : "max-h-[86dvh]"),
              card && !bar && "inset-x-2 max-h-[86dvh] md:inset-x-auto md:w-[392px]",
              card && !bar && (side === "left" ? "bottom-2 md:left-2" : "bottom-6 md:right-6"),
              !card && "inset-x-0 top-[calc(max(var(--safe-top),10px)+2px)] bottom-0", !card && wide("md:top-auto md:mx-auto md:h-[min(920px,84dvh)] md:w-[600px]"),
              !card && !phone && (bar ? "md:bottom-[calc(var(--bar-foot)-8px)]" : "md:bottom-[8dvh] md:data-ending-style:[transform:translateY(112%)] md:data-starting-style:[transform:translateY(112%)]"),
            )}
          >
            <div className={cn("framed flex min-h-0 flex-1 flex-col overflow-hidden border-ink bg-page", card ? "rounded-4xl border-(length:--stroke)" : "rounded-t-4xl border-t-(length:--stroke) [--foot-in:0px]", !card && wide("md:rounded-4xl md:border-(length:--stroke) md:[--foot-in:var(--in)]"))}>
              <span aria-hidden className="absolute inset-x-0 top-[7px] z-20 mx-auto h-1 w-9 rounded-full bg-line" />
              <div className="relative z-10 grid shrink-0 grid-cols-[44px_1fr_44px] items-center gap-2 rim-2.5 pt-3.5">
                {leading ?? <Drawer.Close aria-label="Close" render={<RoundButton />}><X className="size-5" strokeWidth={1.75} /></Drawer.Close>}
                <div className={cn("min-w-0", card ? "pl-1" : "text-center")}>
                  <Drawer.Title className="truncate text-[17px] leading-[22px] font-semibold tracking-[-0.01em]">{title}</Drawer.Title>
                  {subtitle && <p className="text-[13px] leading-[18px] text-soft tabular-nums">{subtitle}</p>}
                </div>
                {trailing ?? <span />}
              </div>
              {pinned}
              <Drawer.Content className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain", !card && (bar ? "pb-[calc(var(--bar-foot)+76px)] [--foot:calc(var(--bar-foot)+60px)]" : "pb-[calc(env(safe-area-inset-bottom)+20px)]"), !card && bar && wide("md:pb-[84px] md:[--foot:68px]"))}>{children}</Drawer.Content>
              {bar && (card
                ? <div aria-hidden className="h-[52px] shrink-0" />
                : <div aria-hidden className={cn("pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[calc(var(--bar-foot)+84px)] rounded-b-[inherit] bg-linear-to-t from-page from-60% to-transparent", wide("md:inset-x-[3px] md:bottom-[3px] md:h-[88px] md:rounded-b-[28px]"))} />)}
            </div>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

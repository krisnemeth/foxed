"use client";
import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import { cn } from "@/lib/utils";

/** shadcn's slider with a thumb sized for fingers and a track in ink. */
function Slider({ className, ...props }: SliderPrimitive.Root.Props<number>) {
  return (
    <SliderPrimitive.Root data-slot="slider" thumbAlignment="edge" className={cn("w-full", className)} {...props}>
      <SliderPrimitive.Control data-base-ui-swipe-ignore className="flex h-11 w-full touch-none items-center select-none">
        <SliderPrimitive.Track className="relative h-[3px] w-full rounded-full bg-line">
          <SliderPrimitive.Indicator className="rounded-full bg-ink" />
          <SliderPrimitive.Thumb className="size-6 rounded-full border-(length:--stroke) border-ink bg-page outline-none transition-transform has-focus-visible:ring-3 has-focus-visible:ring-ink/30 data-dragging:scale-110" />
        </SliderPrimitive.Track>
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}

export { Slider };

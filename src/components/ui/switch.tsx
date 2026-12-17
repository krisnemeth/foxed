"use client";
import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import { cn } from "@/lib/utils";

function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border-(length:--stroke) border-ink bg-page transition-colors outline-none after:absolute after:-inset-2 focus-visible:ring-3 focus-visible:ring-ink/30 data-checked:bg-ink",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="ml-[3px] block size-[calc(22px-2*var(--stroke))] rounded-full bg-ink transition-transform duration-200 ease-out data-checked:translate-x-5 data-checked:bg-page" />
    </SwitchPrimitive.Root>
  );
}

export { Switch };

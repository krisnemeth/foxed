import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** 16px text, so Safari on iPhone doesn't zoom the page when a field gets focus. */
export function Field({ label, hint, ...props }: ComponentProps<typeof Input> & { label: string; hint?: string }) {
  return (
    <div>
      <Label htmlFor={props.name} className="mb-1.5 block text-[14px] leading-5 font-medium">{label}</Label>
      <Input id={props.name} {...props} className="h-12 rounded-lg border-(length:--stroke) border-ink bg-page px-3.5 text-[16px] md:text-[16px] focus-visible:ring-3 focus-visible:ring-ink/25" />
      {hint && <p className="mt-1.5 text-[13px] leading-[18px] text-soft">{hint}</p>}
    </div>
  );
}

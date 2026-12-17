"use client";
import { Minus, Plus } from "lucide-react";
import { RoundButton } from "@/components/ui/sheet";
import { LIMITS } from "@/lib/settings";

export const minutes = (n: number) => (n < 60 ? `${n} min` : `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60} min` : ""}`);

/** The daily reading goal, the same control on the profile and on the timer card. */
export function GoalStepper({ goal, onGoal }: { goal: number; onGoal: (minutes: number) => void }) {
  const [min, max, step] = LIMITS.goal;
  return (
    <div role="group" aria-label="Daily goal" className="flex items-center gap-3">
      <RoundButton aria-label="Lower the goal" disabled={goal <= min} onClick={() => onGoal(Math.max(min, (Math.ceil(goal / step) - 1) * step))} className="disabled:opacity-35"><Minus className="size-5" strokeWidth={2} /></RoundButton>
      <span aria-live="polite" className="min-w-[88px] text-center text-[16px] font-semibold tabular-nums">{goal ? minutes(goal) : "No goal"}</span>
      <RoundButton aria-label="Raise the goal" disabled={goal >= max} onClick={() => onGoal(Math.min(max, (Math.floor(goal / step) + 1) * step))} className="disabled:opacity-35"><Plus className="size-5" strokeWidth={2} /></RoundButton>
    </div>
  );
}

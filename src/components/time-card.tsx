"use client";
import { useCallback, useEffect, useState } from "react";
import { Sheet } from "@/components/ui/sheet";
import { api } from "@/lib/api";
import { currentRow, readingDay, useRowSeconds, useSitting } from "@/lib/reading-timer";
import { GoalStepper, minutes } from "./goal-stepper";
import { clock } from "./reader-chrome";

const weekday = (day: string, weekday: "narrow" | "long") => new Date(`${day}T12:00`).toLocaleDateString("en", { weekday });

/** Today's reading against the daily goal, and the six days before it. */
export function TimeCard({ open, onOpenChange, goal, onGoal, sample }: { open: boolean; onOpenChange: (open: boolean) => void; goal: number; onGoal: (minutes: number) => void; /** minutes on the six days before today, for the landing page */ sample?: readonly number[] }) {
  /** seconds per day, without the stretch being read now: that one is counted here */
  const [past, setPast] = useState<Record<string, number> | null>(null);
  const [failed, setFailed] = useState(false);
  const now = useRowSeconds(), sitting = useSitting();

  const load = useCallback(() => {
    if (sample) return setPast(Object.fromEntries(sample.map((min, i) => [readingDay(6 - i), min * 60])));
    const row = currentRow();
    return api<{ day: string; seconds: number }[]>(`/api/reading?from=${readingDay(6)}${row ? `&except=${row}` : ""}`)
      .then((days) => { setPast(Object.fromEntries(days.map((d) => [d.day, d.seconds]))); setFailed(false); })
      .catch(() => setFailed(true));
  }, [sample]);
  // Once shortly after the book opens, so the card has its numbers ready, and again each time it comes up.
  useEffect(() => { const t = setTimeout(() => void load(), open ? 0 : 2500); return () => clearTimeout(t); }, [load, open]);

  const days = [6, 5, 4, 3, 2, 1, 0].map((ago) => {
    const day = readingDay(ago);
    return { day, ago, min: Math.floor(((past?.[day] ?? 0) + (ago ? 0 : now)) / 60) };
  });
  const today = days[6].min, left = goal - today, most = Math.max(goal, 1, ...days.map((d) => d.min));

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Reading today" kind="card" side="left">
      <div className="rim-4 pt-1">
        <div className="flex items-baseline justify-between gap-3">
          <p className="display text-[44px] tabular-nums">{past || failed ? minutes(today) : "–"}</p>
          {goal > 0 && <p className="tag text-[15px] text-soft tabular-nums">of {minutes(goal)}</p>}
        </div>
        {goal > 0 && <div role="meter" aria-label="Today's reading goal" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(today, goal)} aria-valuetext={`${today} of ${goal} minutes`}
          className="mt-2 h-5 overflow-hidden rounded-full border-(length:--stroke) border-ink">
          <div className="h-full rounded-r-[4px] bg-verb transition-[width] duration-700 ease-[cubic-bezier(.32,.72,0,1)]" style={{ width: `${open ? Math.min(100, (today / goal) * 100) : 0}%` }} />
        </div>}
        <p className="mt-2 flex justify-between gap-3 text-[14px] leading-5 tabular-nums">
          <span className="font-semibold">{!goal ? "No daily goal" : left > 0 ? `${minutes(left)} to go` : "Goal reached"}</span>
          <span className="text-soft">This session {clock(sitting)}</span>
        </p>
        {failed && <p role="alert" className="mt-2 text-[14px] leading-5 text-soft">Your earlier reading couldn&apos;t be loaded, so this only counts since you opened the book.</p>}

        <div className="relative mt-9 h-[60px]">
          {goal > 0 && <div aria-hidden className="absolute inset-x-0 border-t border-dashed border-soft" style={{ bottom: `${(goal / most) * 100}%` }} />}
          <ol aria-label="The last seven days" className="relative flex h-full gap-2">
            {days.map(({ day, ago, min: n }) => (
              <li key={day} aria-label={`${ago ? weekday(day, "long") : "Today"}: ${n} minutes`} className="relative flex h-full flex-1 items-end justify-center">
                {n > 0 && <span className="absolute bg-page px-0.5 text-[11px] leading-[13px] tabular-nums" style={{ bottom: `calc(max(5px, ${(n / most) * 100}%) + 3px)` }}>{n}</span>}
                <span className="block w-5 shrink-0 rounded-t-[4px] bg-verb outline-(length:--stroke) -outline-offset-(--stroke) outline-ink" style={{ height: n ? `max(5px, ${(n / most) * 100}%)` : 0 }} />
              </li>
            ))}
          </ol>
        </div>
        <div aria-hidden className="flex gap-2 border-t-(length:--stroke) border-ink pt-1 text-center text-[12px] leading-4">
          {days.map(({ day, ago }) => <span key={day} className={`flex-1 ${ago ? "text-soft" : "font-semibold"}`}>{ago ? weekday(day, "narrow") : "Today"}</span>)}
        </div>

        <div className="mt-4 flex items-center gap-3">
          <span className="flex-1 text-[16px]">Daily goal</span>
          <GoalStepper goal={goal} onGoal={onGoal} />
        </div>
      </div>
    </Sheet>
  );
}

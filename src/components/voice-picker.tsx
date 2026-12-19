"use client";
import { useEffect } from "react";
import { chooseVoice, prepare, speak, useVoice, type Voice } from "@/lib/speech";

const VOICES: { id: Voice; name: string }[] = [{ id: "female", name: "Female" }, { id: "male", name: "Male" }];

/** Who reads the words aloud. With a sample, each choice says it at once, so the choice can be made by ear. */
export function VoicePicker({ onPick, sample }: { onPick?: () => void; sample?: string }) {
  const voice = useVoice();
  useEffect(() => { if (sample) VOICES.forEach((v) => void prepare(sample, "hu", v.id)); }, [sample]);
  return (
    <div className="inline-flex rounded-full border-(length:--stroke) border-ink bg-page rim-1" role="radiogroup" aria-label="Voice">
      {VOICES.map((v) => (
        <button key={v.id} type="button" role="radio" aria-checked={voice === v.id} onClick={() => { chooseVoice(v.id); if (sample) void speak(sample, "hu").catch(() => {}); onPick?.(); }}
          className="h-9 rounded-full px-4 text-[14px] text-ink aria-checked:bg-ink aria-checked:font-semibold aria-checked:text-page">{v.name}</button>
      ))}
    </div>
  );
}

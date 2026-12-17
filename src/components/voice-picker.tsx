"use client";
import { chooseVoice, useVoice, type Voice } from "@/lib/speech";

const VOICES: { id: Voice; name: string }[] = [{ id: "female", name: "Female" }, { id: "male", name: "Male" }];

/** Who reads the words aloud. */
export function VoicePicker({ onPick }: { onPick?: () => void }) {
  const voice = useVoice();
  return (
    <div className="inline-flex rounded-full border-(length:--stroke) border-ink bg-page rim-1" role="radiogroup" aria-label="Voice">
      {VOICES.map((v) => (
        <button key={v.id} type="button" role="radio" aria-checked={voice === v.id} onClick={() => { chooseVoice(v.id); onPick?.(); }}
          className="h-9 rounded-full px-4 text-[14px] text-ink aria-checked:bg-ink aria-checked:font-semibold aria-checked:text-page">{v.name}</button>
      ))}
    </div>
  );
}

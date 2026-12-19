"use client";
import { Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { prepare, speak, useVoice } from "@/lib/speech";
import { cn } from "@/lib/utils";

/** Reads a word aloud, and shows it is doing so: on a phone with the sound off that is the only sign. */
export function SayButton({ text, lang, label = `Hear ${text}`, className }: { text: string; lang: string; label?: string; className?: string }) {
  const [on, setOn] = useState(0);
  const button = useRef<HTMLButtonElement>(null), voice = useVoice();
  // Fetched as it comes into view, so the tap finds it ready.
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { o.disconnect(); void prepare(text, lang); } }, { rootMargin: "200px" });
    o.observe(button.current!);
    return () => o.disconnect();
  }, [text, lang, voice]);
  const say = () => {
    setOn((n) => n + 1);
    speak(text, lang).catch((e: Error) => toast.error(e.message)).finally(() => setOn((n) => n - 1));
  };
  return (
    <button ref={button} type="button" aria-label={label} onClick={say} className={cn("press grid size-11 shrink-0 place-items-center rounded-full", className)}>
      <Volume2 className={cn("size-5", on > 0 && "animate-pulse")} strokeWidth={on > 0 ? 2.5 : 1.75} />
    </button>
  );
}

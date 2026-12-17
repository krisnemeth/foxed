"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Field } from "@/components/field";
import { GoalStepper } from "@/components/goal-stepper";
import { ThemeGrid } from "@/components/reader-settings";
import { VoicePicker } from "@/components/voice-picker";
import { speak } from "@/lib/speech";
import { api } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { forgetBooks } from "@/lib/book-client";
import { forgetSitting } from "@/lib/reading-timer";
import type { ReaderSettings } from "@/lib/settings";
import { applyTheme } from "@/lib/themes";

const Row = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="grid gap-x-12 gap-y-5 border-t border-line py-9 md:grid-cols-[220px_1fr]">
    <h2 className="text-[17px] leading-6 font-semibold">{title}</h2>
    <div className="max-w-[460px]">{children}</div>
  </section>
);
const button = "press h-11 rounded-full bg-ink px-5 text-[15px] font-semibold text-page disabled:opacity-50";

/** Minutes for the first hour, tenths of an hour up to ten, then whole hours. Always rounded down. */
const timeRead = (seconds: number): [number, string] => {
  const min = Math.floor(seconds / 60), hours = seconds / 3600;
  if (min < 60) return [min, min === 1 ? "Minute read" : "Minutes read"];
  const n = hours < 10 ? Math.floor(hours * 10) / 10 : Math.floor(hours);
  return [n, n === 1 ? "Hour read" : "Hours read"];
};

export function Profile({ name, email, stats, settings: stored }: {
  name: string; email: string; stats: { books: number; words: number; seconds: number; learned: number }; settings: ReaderSettings;
}) {
  const router = useRouter();
  const [settings, setSettings] = useState(stored);
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const [busy, setBusy] = useState("");

  /** Saved one after another, so quick taps can't arrive out of order. */
  const change = (part: Partial<ReaderSettings>) => {
    const json = { ...settings, ...part };
    setSettings(json);
    saving.current = saving.current.then(() => api("/api/settings", { method: "PUT", json })).catch((e: Error) => toast.error(e.message));
  };

  const submit = (id: string, action: (data: FormData, form: HTMLFormElement) => Promise<void>) => async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(id);
    try { await action(new FormData(form), form); } catch (err) { toast.error((err as Error).message || "Something went wrong. Try again."); }
    setBusy("");
  };

  return (
    <div>
      <h1 className="display text-[36px] break-words md:text-[44px]">{name}</h1>
      <dl className="mt-7 mb-10 grid grid-cols-2 overflow-hidden rounded-2xl border-(length:--stroke) border-ink md:grid-cols-4">
        {([
          [stats.books, stats.books === 1 ? "Book" : "Books", "noun"],
          [stats.words, stats.words === 1 ? "Word saved" : "Words saved", "other"],
          [...timeRead(stats.seconds), "verb"],
          [stats.learned, stats.learned === 1 ? "Word learned" : "Words learned", "adj"],
        ] as const).map(([n, label, c]) => (
          <div key={c} className="flex flex-col-reverse p-4 md:p-6" style={{ background: `var(--${c})` }}>
            <dt className="text-[13px] leading-5 md:text-[15px]">{label}</dt>
            <dd className="display text-[38px] tabular-nums md:text-[56px]">{n}</dd>
          </div>
        ))}
      </dl>

      <Row title="Daily goal">
        <GoalStepper goal={settings.goal} onGoal={(goal) => change({ goal })} />
        <p className="mt-3 text-[14px] leading-5 text-soft">How long you&apos;d like to read each day. Tap the timer in a book to see how far you&apos;ve got.</p>
      </Row>

      <Row title="Theme">
        <ThemeGrid value={settings.theme} onPick={(theme) => { applyTheme(theme); change({ theme }); }} />
      </Row>

      <Row title="Voice">
        <VoicePicker onPick={() => void speak("Jó olvasást!", "hu").catch((e: Error) => toast.error(e.message))} />
        <p className="mt-3 text-[14px] leading-5 text-soft">Reads your words aloud. Without a connection, the voice built into your device takes over.</p>
      </Row>

      <Row title="Your details">
        <form className="space-y-4" onSubmit={submit("name", async (d) => {
          const { error } = await authClient.updateUser({ name: String(d.get("name")).trim() });
          if (error) throw new Error(error.message);
          toast("Name saved.");
          router.refresh();
        })}>
          <Field name="name" label="Name" defaultValue={name} required maxLength={80} autoComplete="name" />
          <p className="text-[15px] text-soft">Signed in as {email}</p>
          <button disabled={busy === "name"} className={button}>Save name</button>
        </form>
      </Row>

      <Row title="Password">
        <form className="space-y-4" onSubmit={submit("password", async (d, form) => {
          const { error } = await authClient.changePassword({
            currentPassword: String(d.get("current")), newPassword: String(d.get("password")), revokeOtherSessions: true,
          });
          if (error) throw new Error(error.message);
          form.reset();
          toast("Password changed. Other devices have been signed out.");
        })}>
          <input type="email" name="username" value={email} autoComplete="username" readOnly hidden />
          <Field name="current" label="Current password" type="password" required autoComplete="current-password" />
          <Field name="password" label="New password" type="password" required minLength={8} autoComplete="new-password" hint="At least 8 characters." />
          <button disabled={busy === "password"} className={button}>Change password</button>
        </form>
      </Row>

      <Row title="This device">
        <button type="button" disabled={busy === "out"} className="press h-11 rounded-full border-(length:--stroke) border-ink px-5 text-[15px] font-semibold"
          onClick={async () => {
            setBusy("out");
            const { error } = await authClient.signOut();
            if (error) { setBusy(""); return toast.error(error.message ?? "Couldn't sign out. Try again."); }
            forgetSitting();
            await forgetBooks();
            location.assign("/");
          }}>Sign out</button>
        <p className="mt-3 text-[14px] leading-5 text-soft">Signing out also clears the books kept on this device. They stay in your account.</p>
      </Row>
    </div>
  );
}

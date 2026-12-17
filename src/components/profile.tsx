"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Field } from "@/components/field";
import { ThemeGrid } from "@/components/reader-settings";
import { api } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { forgetBooks } from "@/lib/book-client";
import type { ReaderSettings } from "@/lib/settings";
import { applyTheme } from "@/lib/themes";

const Row = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="grid gap-x-12 gap-y-5 border-t border-line py-9 md:grid-cols-[220px_1fr]">
    <h2 className="text-[17px] leading-6 font-semibold">{title}</h2>
    <div className="max-w-[460px]">{children}</div>
  </section>
);
const button = "press h-11 rounded-lg bg-ink px-5 text-[15px] font-semibold text-page disabled:opacity-50";

export function Profile({ name, email, stats, settings }: {
  name: string; email: string; stats: { books: number; words: number; learned: number }; settings: ReaderSettings;
}) {
  const router = useRouter();
  const [theme, setTheme] = useState(settings.theme);
  const [busy, setBusy] = useState("");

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
      <dl className="mt-7 mb-10 grid grid-cols-3 overflow-hidden rounded-2xl border-(length:--stroke) border-ink">
        {([["Books", stats.books, "noun"], ["Words saved", stats.words, "other"], ["Learned", stats.learned, "adj"]] as const).map(([label, n, c]) => (
          <div key={label} className="flex flex-col-reverse p-4 md:p-6" style={{ background: `var(--${c})` }}>
            <dt className="text-[13px] leading-5 md:text-[15px]">{label}</dt>
            <dd className="display text-[38px] tabular-nums md:text-[56px]">{n}</dd>
          </div>
        ))}
      </dl>

      <Row title="Theme">
        <ThemeGrid value={theme} onPick={(id) => {
          setTheme(id);
          applyTheme(id);
          api("/api/settings", { method: "PUT", json: { ...settings, theme: id } }).catch((e: Error) => toast.error(e.message));
        }} />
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
        <button type="button" disabled={busy === "out"} className="press h-11 rounded-lg border-(length:--stroke) border-ink px-5 text-[15px] font-semibold"
          onClick={async () => {
            setBusy("out");
            const { error } = await authClient.signOut();
            if (error) { setBusy(""); return toast.error(error.message ?? "Couldn't sign out. Try again."); }
            await forgetBooks();
            location.assign("/");
          }}>Sign out</button>
        <p className="mt-3 text-[14px] leading-5 text-soft">Signing out also clears the books kept on this device. They stay in your account.</p>
      </Row>
    </div>
  );
}

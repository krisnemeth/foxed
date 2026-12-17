"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Field } from "@/components/field";
import { Wordmark } from "@/components/wordmark";
import { authClient } from "@/lib/auth-client";

type View = "sign-in" | "sign-up" | "forgot-password";
const COPY = {
  "sign-in": { title: "Welcome back", action: "Sign in", colour: "noun", hu: "Olvassunk!", en: "Let's read!" },
  "sign-up": { title: "Start your library", action: "Create account", colour: "other", hu: "Jó olvasást!", en: "Enjoy your reading!" },
  "forgot-password": { title: "Reset your password", action: "Email me a code", colour: "adj", hu: "Semmi baj.", en: "No harm done." },
} as const;

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email and password don't match. Check them and try again.",
  USER_ALREADY_EXISTS: "There's already an account with that email. Try signing in.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "There's already an account with that email. Try signing in.",
  INVALID_OTP: "That code isn't right. Check the email and try again.",
  OTP_EXPIRED: "That code has expired. Ask for a new one.",
  PASSWORD_TOO_SHORT: "Use at least 8 characters for your password.",
};

export function AuthForm({ view }: { view: View }) {
  const copy = COPY[view];
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState("");

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const get = (k: string) => String(d.get(k) ?? "");
    const email = sentTo || get("email").trim();
    setBusy(true);
    setError("");
    try {
      const { error } =
        view === "sign-in" ? await authClient.signIn.email({ email, password: get("password") })
          : view === "sign-up" ? await authClient.signUp.email({ email, password: get("password"), name: get("name").trim() })
            : !sentTo ? await authClient.emailOtp.sendVerificationOtp({ email, type: "forget-password" })
              : await authClient.emailOtp.resetPassword({ email, otp: get("otp").trim(), password: get("password") });
      if (error) throw Object.assign(new Error(error.message), { code: error.code });
      if (view === "forgot-password" && !sentTo) { setSentTo(email); setBusy(false); return; }
      if (view === "forgot-password") await authClient.signIn.email({ email, password: get("password") });
      // A full load, so the server sees the new session everywhere at once.
      location.assign("/library");
    } catch (err) {
      const { code, message } = err as Error & { code?: string };
      setError(MESSAGES[code ?? ""] ?? (message || "Something went wrong. Try again."));
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-5 pt-safe pb-safe md:px-10">
        <div className="flex h-16 items-center"><Wordmark /></div>
        <div className="mx-auto flex w-full max-w-[380px] flex-1 flex-col justify-center pb-24">
          <h1 className="display text-[38px]">{copy.title}</h1>
          {sentTo && <p className="mt-3 text-[16px] leading-6">If {sentTo} has an account, a code is on its way there.</p>}
          <form onSubmit={submit} className="mt-8 space-y-4">
            {view === "sign-up" && <Field name="name" label="Name" required maxLength={80} autoComplete="name" />}
            {!sentTo && <Field name="email" label="Email" type="email" required autoComplete="email" autoCapitalize="none" spellCheck={false} />}
            {sentTo && <Field name="otp" label="Code from the email" required inputMode="numeric" autoComplete="one-time-code" />}
            {(view !== "forgot-password" || sentTo) && (
              <Field name="password" label={sentTo ? "New password" : "Password"} type="password" required minLength={view === "sign-in" ? undefined : 8}
                autoComplete={view === "sign-in" ? "current-password" : "new-password"} hint={view === "sign-in" ? undefined : "At least 8 characters."} />
            )}
            {error && <p role="alert" className="rounded-lg border-(length:--stroke) border-destructive px-3.5 py-2.5 text-[15px] leading-[21px] text-destructive">{error}</p>}
            <button disabled={busy} className="press h-12 w-full rounded-lg bg-ink text-[16px] font-semibold text-page disabled:opacity-60">{sentTo ? "Set new password" : copy.action}</button>
          </form>
          <div className="mt-6 flex flex-wrap justify-between gap-x-6 text-[15px]">
            {view !== "sign-in" && <Link className="inline-flex min-h-11 items-center underline underline-offset-3" href="/auth/sign-in">Sign in instead</Link>}
            {view === "sign-in" && <Link className="inline-flex min-h-11 items-center underline underline-offset-3" href="/auth/sign-up">Create an account</Link>}
            {view === "sign-in" && <Link className="inline-flex min-h-11 items-center underline underline-offset-3" href="/auth/forgot-password">Forgot password?</Link>}
          </div>
        </div>
      </div>
      <div className="hidden flex-col justify-end border-l-(length:--stroke) border-ink p-12 lg:flex" style={{ background: `var(--${copy.colour})` }}>
        <p lang="hu" className="display text-[clamp(4rem,8vw,7.5rem)]">{copy.hu}</p>
        <p className="mt-4 text-[19px]">{copy.en}</p>
      </div>
    </div>
  );
}

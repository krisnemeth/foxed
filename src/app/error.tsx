"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-desk p-6">
      <div className="max-w-md">
        <h1 className="display text-[40px]">That didn&apos;t load</h1>
        <p className="mt-4 text-[17px] leading-[1.55]">Your books and words are safe. Check your connection and try again.</p>
        <button type="button" onClick={reset} className="press mt-7 h-12 rounded-full bg-ink px-6 text-[16px] font-semibold text-page">Try again</button>
      </div>
    </main>
  );
}

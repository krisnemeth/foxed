import { Figure } from "@/components/figure";
import Link from "next/link";

export const metadata = { title: "Not found" };
export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-adj p-6">
      <div className="max-w-md">
        <Figure of="lost" className="mb-4 max-w-[260px]" />
        <h1 className="display text-[48px]">This page has been torn out</h1>
        <p className="mt-4 text-[17px] leading-[1.55]">The book may have been removed, or the link is wrong.</p>
        <Link href="/library" className="press mt-7 inline-flex h-12 items-center rounded-full bg-ink px-6 text-[16px] font-semibold text-page">Go to your library</Link>
      </div>
    </main>
  );
}

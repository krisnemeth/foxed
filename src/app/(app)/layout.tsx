import { AppNav } from "@/components/app-nav";
import { requireUser } from "@/lib/auth-server";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  await requireUser();
  return (
    <div className="min-h-dvh pb-[113px] md:pb-16">
      <AppNav />
      <main className="mx-auto max-w-[1120px] px-5 pt-[calc(env(safe-area-inset-top)+20px)] md:px-10 md:pt-10">{children}</main>
    </div>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AuthForm } from "@/components/auth-form";

const TITLES = { "sign-in": "Sign in", "sign-up": "Create account", "forgot-password": "Reset password" } as const;
type View = keyof typeof TITLES;

export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(TITLES).map((path) => ({ path }));

export async function generateMetadata({ params }: PageProps<"/auth/[path]">): Promise<Metadata> {
  return { title: TITLES[(await params).path as View] };
}

export default async function AuthPage({ params }: PageProps<"/auth/[path]">) {
  const { path } = await params;
  if (!(path in TITLES)) notFound();
  return <AuthForm key={path} view={path as View} />;
}

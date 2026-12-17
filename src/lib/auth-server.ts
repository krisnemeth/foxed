import "server-only";
import { createNeonAuth } from "@neon/auth/next/server";
import { redirect } from "next/navigation";

export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
});

export async function currentUser() {
  const { data } = await auth.getSession();
  return data?.user ?? null;
}

/** For pages. Proxy already redirects; this is the check that actually guards data. */
export async function requireUser() {
  return (await currentUser()) ?? redirect("/auth/sign-in");
}

/** Words from before this can't be in the reader's list: it starts with the login, and never spans more than a night. */
export async function listStart(): Promise<Date> {
  const { data } = await auth.getSession();
  const login = data?.session?.createdAt ? new Date(data.session.createdAt).getTime() : 0;
  return new Date(Math.max(login, Date.now() - 25 * 3600_000));
}

type Handler<C> = (req: Request, ctx: C, userId: string) => Promise<Response>;

/** For route handlers: 401 without a session, otherwise runs with the user's id. */
export const withUser = <C>(handler: Handler<C>) => async (req: Request, ctx: C) => {
  const user = await currentUser();
  return user ? handler(req, ctx, user.id) : Response.json({ error: "Sign in to continue." }, { status: 401 });
};

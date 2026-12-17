import { auth } from "@/lib/auth-server";
import { outgoing } from "@/lib/dev-cookies";

type Ctx = { params: Promise<{ path: string[] }> };
const handlers = auth.handler();
const wrap = (h: (r: Request, c: Ctx) => Promise<Response>) => async (r: Request, c: Ctx) => {
  const res = await h(r, c);
  return outgoing(new Response(res.body, { status: res.status, headers: res.headers }));
};

export const GET = wrap(handlers.GET);
export const POST = wrap(handlers.POST);
export const PUT = wrap(handlers.PUT);
export const PATCH = wrap(handlers.PATCH);
export const DELETE = wrap(handlers.DELETE);

import { withUser } from "@/lib/auth-server";
import { lookup } from "@/lib/dictionary";

export const GET = withUser(async (req) => {
  const q = new URL(req.url).searchParams;
  const word = q.get("word")?.slice(0, 200) ?? "";
  const lang = q.get("lang") ?? "hu";
  if (!word || !/^[a-z]{2,3}$/.test(lang)) return Response.json({ error: "Missing word." }, { status: 400 });
  return Response.json(await lookup(word, lang), { headers: { "cache-control": "private, max-age=86400" } });
});

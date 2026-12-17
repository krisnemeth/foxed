import { db, readerSettings } from "@/db";
import { withUser } from "@/lib/auth-server";
import { cleanSettings } from "@/lib/settings";

export const PUT = withUser(async (req, _ctx, userId) => {
  const data = cleanSettings(await req.json().catch(() => null));
  await db.insert(readerSettings).values({ userId, data })
    .onConflictDoUpdate({ target: readerSettings.userId, set: { data, updatedAt: new Date() } });
  return Response.json(data);
});

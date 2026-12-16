import { db } from "@/db";
import { userInventory, users } from "@/db/schema";
import { and, count, desc, eq, ilike, isNull, ne } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { ensureSeeded } from "@/db/seed-core";
import type { PlayerSummaryDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  await ensureSeeded();
  const me = await getCurrentUser();
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim();

  const conditions = [eq(users.isBanned, false)];
  if (me) conditions.push(ne(users.id, me.id));
  if (q) conditions.push(ilike(users.username, `%${q}%`));

  const rows = await db
    .select({
      id: users.id,
      username: users.username,
      role: users.role,
      avatarSkinSlug: users.avatarSkinSlug,
      xp: users.xp,
      casesOpenedCount: users.casesOpenedCount,
    })
    .from(users)
    .where(and(...conditions))
    .orderBy(desc(users.xp), desc(users.id))
    .limit(40);

  const invCounts = await db
    .select({
      userId: userInventory.userId,
      cnt: count(),
    })
    .from(userInventory)
    .where(isNull(userInventory.lockedInTradeId))
    .groupBy(userInventory.userId);

  const countMap = new Map(invCounts.map((r) => [r.userId, Number(r.cnt)]));

  const players: PlayerSummaryDTO[] = rows.map((r) => ({
    id: r.id,
    username: r.username,
    role: r.role,
    avatarSkinSlug: r.avatarSkinSlug,
    xp: r.xp,
    casesOpenedCount: r.casesOpenedCount,
    inventoryCount: countMap.get(r.id) ?? 0,
  }));

  return Response.json({ players });
}

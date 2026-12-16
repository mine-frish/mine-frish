import { db } from "@/db";
import { userInventory, users } from "@/db/schema";
import { count, desc, ilike } from "drizzle-orm";
import { normalizePermissions, requirePermission, resolveAllowedLocale } from "@/lib/auth";
import type { AdminUserDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { user, error } = await requirePermission("any_staff");
  if (error || !user) return error!;

  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim();

  const rows = q
    ? await db
        .select()
        .from(users)
        .where(ilike(users.username, `%${q}%`))
        .orderBy(desc(users.id))
        .limit(100)
    : await db.select().from(users).orderBy(desc(users.id)).limit(100);

  const invCounts = await db
    .select({ userId: userInventory.userId, cnt: count() })
    .from(userInventory)
    .groupBy(userInventory.userId);
  const countMap = new Map(invCounts.map((r) => [r.userId, Number(r.cnt)]));

  const list: AdminUserDTO[] = rows.map((r) => ({
    id: r.id,
    username: r.username,
    role: r.role,
    permissions: normalizePermissions(r.role, r.permissions),
    balance: r.balance,
    xp: r.xp,
    locale: resolveAllowedLocale(r.locale, r.role),
    avatarSkinSlug: r.avatarSkinSlug,
    isBanned: r.isBanned,
    casesOpenedCount: r.casesOpenedCount,
    inventoryCount: countMap.get(r.id) ?? 0,
    createdAt: r.createdAt.toISOString(),
  }));

  return Response.json({ users: list });
}

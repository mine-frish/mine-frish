import { db } from "@/db";
import { users } from "@/db/schema";
import { and, eq, gte, sql } from "drizzle-orm";
import { requireUser, sanitizeUser } from "@/lib/auth";
import { BP_TIER_SKIP_PRICE, MAX_BP_TIER, XP_PER_TIER } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function POST() {
  const { user, error } = await requireUser();
  if (error || !user) return error!;

  const maxXp = MAX_BP_TIER * XP_PER_TIER;
  if (user.xp >= maxXp) {
    return Response.json({ error: "Already at max tier" }, { status: 400 });
  }

  const [updated] = await db
    .update(users)
    .set({
      balance: sql`${users.balance} - ${BP_TIER_SKIP_PRICE}`,
      xp: sql`LEAST(${maxXp}, ${users.xp} + ${XP_PER_TIER})`,
    })
    .where(and(eq(users.id, user.id), gte(users.balance, BP_TIER_SKIP_PRICE)))
    .returning();

  if (!updated) {
    return Response.json({ error: "Not enough Frost Coins" }, { status: 400 });
  }

  return Response.json({ user: sanitizeUser(updated) });
}

import { db } from "@/db";
import { users } from "@/db/schema";
import { and, eq, gte, sql } from "drizzle-orm";
import { requireUser, sanitizeUser } from "@/lib/auth";
import { BP_PREMIUM_PRICE } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function POST() {
  const { user, error } = await requireUser();
  if (error || !user) return error!;

  if (user.battlePassPremium) {
    return Response.json({ error: "VIP Frost already unlocked" }, { status: 409 });
  }

  const [updated] = await db
    .update(users)
    .set({
      balance: sql`${users.balance} - ${BP_PREMIUM_PRICE}`,
      battlePassPremium: true,
    })
    .where(
      and(
        eq(users.id, user.id),
        eq(users.battlePassPremium, false),
        gte(users.balance, BP_PREMIUM_PRICE)
      )
    )
    .returning();

  if (!updated) {
    return Response.json({ error: "Not enough Frost Coins" }, { status: 400 });
  }

  return Response.json({ user: sanitizeUser(updated) });
}

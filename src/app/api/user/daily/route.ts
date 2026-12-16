import { db } from "@/db";
import { users } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { requireUser, sanitizeUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const COOLDOWN_MS = 20 * 60 * 60 * 1000;
const DAILY_COINS = 500;
const DAILY_XP = 150;

export async function POST() {
  const { user, error } = await requireUser();
  if (error || !user) return error!;

  if (user.lastDailyClaimAt) {
    const elapsed = Date.now() - new Date(user.lastDailyClaimAt).getTime();
    if (elapsed < COOLDOWN_MS) {
      return Response.json(
        { error: "Daily bonus already claimed", nextAt: new Date(new Date(user.lastDailyClaimAt).getTime() + COOLDOWN_MS).toISOString() },
        { status: 429 }
      );
    }
  }

  const [updated] = await db
    .update(users)
    .set({
      balance: sql`${users.balance} + ${DAILY_COINS}`,
      xp: sql`${users.xp} + ${DAILY_XP}`,
      lastDailyClaimAt: new Date(),
    })
    .where(eq(users.id, user.id))
    .returning();

  return Response.json({
    user: sanitizeUser(updated),
    reward: { coins: DAILY_COINS, xp: DAILY_XP },
  });
}

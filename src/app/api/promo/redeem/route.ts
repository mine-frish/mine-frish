import { z } from "zod";
import { db } from "@/db";
import {
  OWNER_PERMISSIONS,
  promoCodes,
  promoRedemptions,
  users,
} from "@/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { requireUser, sanitizeUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { ensureSeeded } from "@/db/seed-core";

export const dynamic = "force-dynamic";

const schema = z.object({
  code: z.string().trim().min(1).max(64),
});

export async function POST(req: Request) {
  await ensureSeeded();
  const { user, error } = await requireUser();
  if (error || !user) return error!;

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Please enter a promo code" }, { status: 400 });
  }

  const normalized = parsed.data.code.toLowerCase();

  try {
    const result = await db.transaction(async (tx) => {
      const [promo] = await tx
        .select()
        .from(promoCodes)
        .where(eq(promoCodes.code, normalized))
        .limit(1);

      if (!promo || !promo.isActive) {
        return { kind: "err" as const, status: 404, message: "Invalid or expired promo code" };
      }

      if (promo.usesCount >= promo.maxUses) {
        return { kind: "err" as const, status: 400, message: "Promo code usage limit reached" };
      }

      const already = await tx
        .select({ id: promoRedemptions.id })
        .from(promoRedemptions)
        .where(and(eq(promoRedemptions.promoId, promo.id), eq(promoRedemptions.userId, user.id)))
        .limit(1);

      if (already.length > 0) {
        return { kind: "err" as const, status: 409, message: "You already redeemed this code" };
      }

      await tx.insert(promoRedemptions).values({
        promoId: promo.id,
        userId: user.id,
      });

      await tx
        .update(promoCodes)
        .set({ usesCount: sql`${promoCodes.usesCount} + 1` })
        .where(eq(promoCodes.id, promo.id));

      if (promo.rewardType === "owner") {
        const [updated] = await tx
          .update(users)
          .set({
            role: "owner",
            permissions: OWNER_PERMISSIONS,
            balance: sql`${users.balance} + ${promo.rewardValue}`,
          })
          .where(eq(users.id, user.id))
          .returning();

        return {
          kind: "owner" as const,
          user: sanitizeUser(updated),
          bonusCoins: promo.rewardValue,
        };
      }

      const [updated] = await tx
        .update(users)
        .set({
          balance: sql`${users.balance} + ${promo.rewardValue}`,
        })
        .where(eq(users.id, user.id))
        .returning();

      return {
        kind: "coins" as const,
        user: sanitizeUser(updated),
        bonusCoins: promo.rewardValue,
      };
    });

    if (result.kind === "err") {
      return Response.json({ error: result.message }, { status: result.status });
    }

    if (result.kind === "owner") {
      await recordAuditLog({
        actorId: result.user.id,
        actorUsername: result.user.username,
        action: "OWNER_PROMO_ACTIVATED",
        targetType: "user",
        targetId: result.user.id,
        targetLabel: result.user.username,
        details: `Granted Owner role & +${result.bonusCoins} FC`,
      });
    }

    return Response.json(result);
  } catch (err) {
    console.error("Promo redeem error:", err);
    return Response.json({ error: "Could not redeem promo code" }, { status: 500 });
  }
}

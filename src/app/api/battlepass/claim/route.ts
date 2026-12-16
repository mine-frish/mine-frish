import { z } from "zod";
import { db } from "@/db";
import {
  battlePassClaims,
  battlePassTiers,
  liveDrops,
  skins,
  userInventory,
  users,
} from "@/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { requireUser, sanitizeUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const schema = z.object({
  tier: z.number().int().min(1).max(20),
  track: z.enum(["free", "premium"]),
});

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error || !user) return error!;

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid tier or track" }, { status: 400 });
  }

  const { tier, track } = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const [freshUser] = await tx
        .select()
        .from(users)
        .where(eq(users.id, user.id))
        .limit(1);

      const [tierRow] = await tx
        .select()
        .from(battlePassTiers)
        .where(eq(battlePassTiers.tier, tier))
        .limit(1);

      if (!freshUser || !tierRow) {
        return { kind: "err" as const, status: 404, message: "Tier not found" };
      }

      if (freshUser.xp < tierRow.xpRequired) {
        return { kind: "err" as const, status: 403, message: "Not enough XP for this tier" };
      }

      if (track === "premium" && !freshUser.battlePassPremium) {
        return { kind: "err" as const, status: 403, message: "VIP Frost track required" };
      }

      const existing = await tx
        .select({ id: battlePassClaims.id })
        .from(battlePassClaims)
        .where(
          and(
            eq(battlePassClaims.userId, user.id),
            eq(battlePassClaims.tier, tier),
            eq(battlePassClaims.track, track)
          )
        )
        .limit(1);

      if (existing.length > 0) {
        return { kind: "err" as const, status: 409, message: "Already claimed" };
      }

      await tx.insert(battlePassClaims).values({
        userId: user.id,
        tier,
        track,
      });

      const rewardType =
        track === "free" ? tierRow.freeRewardType : tierRow.premiumRewardType;
      const rewardValue =
        track === "free" ? tierRow.freeRewardValue : tierRow.premiumRewardValue;

      if (rewardType === "coins") {
        const [updated] = await tx
          .update(users)
          .set({ balance: sql`${users.balance} + ${rewardValue}` })
          .where(eq(users.id, user.id))
          .returning();
        return {
          kind: "ok" as const,
          rewardType: "coins",
          amount: rewardValue,
          user: sanitizeUser(updated),
        };
      }

      const [skin] = await tx
        .select()
        .from(skins)
        .where(eq(skins.id, rewardValue))
        .limit(1);

      if (!skin) {
        return { kind: "err" as const, status: 500, message: "Reward skin missing" };
      }

      await tx.insert(userInventory).values({
        userId: user.id,
        skinId: skin.id,
        source: "battlepass",
      });

      if (skin.price >= 900) {
        await tx.insert(liveDrops).values({
          userId: user.id,
          username: freshUser.username,
          userRole: freshUser.role,
          skinId: skin.id,
          source: "battlepass",
          caseName: `Pass Tier ${tier}`,
        });
      }

      return {
        kind: "ok" as const,
        rewardType: "skin",
        skin: {
          id: skin.id,
          slug: skin.slug,
          name: skin.name,
          nameRu: skin.nameRu,
          nameUk: skin.nameUk,
          rarity: skin.rarity,
          price: skin.price,
        },
        user: sanitizeUser(freshUser),
      };
    });

    if (result.kind === "err") {
      return Response.json({ error: result.message }, { status: result.status });
    }
    return Response.json(result);
  } catch (err) {
    console.error("BP claim error:", err);
    return Response.json({ error: "Failed to claim reward" }, { status: 500 });
  }
}

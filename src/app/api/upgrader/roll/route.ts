import { z } from "zod";
import { db } from "@/db";
import { liveDrops, skins, userInventory, users } from "@/db/schema";
import { and, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import { requireUser, sanitizeUser, secureRandomFloat } from "@/lib/auth";

export const dynamic = "force-dynamic";

const schema = z.object({
  sourceInventoryIds: z.array(z.number().int().positive()).max(12).default([]),
  coinBoost: z.number().int().min(0).max(500000).default(0),
  targetSkinId: z.number().int().positive(),
  direction: z.enum(["under", "over"]).default("under"),
});

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error || !user) return error!;

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid upgrade payload" }, { status: 400 });
  }

  const uniqueSourceIds = Array.from(new Set(parsed.data.sourceInventoryIds));
  const { coinBoost, targetSkinId, direction } = parsed.data;

  if (uniqueSourceIds.length === 0 && coinBoost <= 0) {
    return Response.json({ error: "Select a skin or coin boost" }, { status: 400 });
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [targetSkin] = await tx
        .select()
        .from(skins)
        .where(eq(skins.id, targetSkinId))
        .limit(1);

      if (!targetSkin) {
        return { kind: "err" as const, status: 404, message: "Target skin not found" };
      }

      let sourceSkinValue = 0;
      if (uniqueSourceIds.length > 0) {
        const owned = await tx
          .select({ id: userInventory.id, price: skins.price })
          .from(userInventory)
          .innerJoin(skins, eq(userInventory.skinId, skins.id))
          .where(
            and(
              eq(userInventory.userId, user.id),
              inArray(userInventory.id, uniqueSourceIds),
              isNull(userInventory.lockedInTradeId)
            )
          );

        if (owned.length !== uniqueSourceIds.length) {
          return {
            kind: "err" as const,
            status: 400,
            message: "Some selected skins are unavailable or locked in a trade",
          };
        }
        sourceSkinValue = owned.reduce((acc, o) => acc + o.price, 0);
      }

      const offerValue = sourceSkinValue + coinBoost;
      if (offerValue <= 0 || offerValue >= targetSkin.price) {
        return {
          kind: "err" as const,
          status: 400,
          message: "Target skin must be worth more than your offer",
        };
      }

      // 95% RTP fairness factor, clamped between 1% and 85%
      const rawChance = (offerValue / targetSkin.price) * 95;
      const chance = Math.round(rawChance * 100) / 100;
      if (chance < 1 || chance > 85) {
        return {
          kind: "err" as const,
          status: 400,
          message: "Upgrade chance must be between 1% and 85%",
        };
      }

      const multiplier = Math.round((targetSkin.price / offerValue) * 100) / 100;

      // Debit coinBoost if any
      if (coinBoost > 0) {
        const [debited] = await tx
          .update(users)
          .set({ balance: sql`${users.balance} - ${coinBoost}` })
          .where(and(eq(users.id, user.id), gte(users.balance, coinBoost)))
          .returning({ id: users.id });
        if (!debited) {
          return { kind: "err" as const, status: 400, message: "Not enough Frost Coins for boost" };
        }
      }

      // Consume source skins
      if (uniqueSourceIds.length > 0) {
        await tx.delete(userInventory).where(inArray(userInventory.id, uniqueSourceIds));
      }

      const roll = Math.round(secureRandomFloat() * 10000) / 100; // 0.00 .. 99.99
      const won = direction === "under" ? roll < chance : roll >= 100 - chance;
      const xpEarned = won ? 95 : 50;

      let newInventoryId: number | null = null;
      if (won) {
        const [inserted] = await tx
          .insert(userInventory)
          .values({
            userId: user.id,
            skinId: targetSkin.id,
            source: "upgrade",
          })
          .returning({ id: userInventory.id });
        newInventoryId = inserted.id;
      }

      const [updatedUser] = await tx
        .update(users)
        .set({
          xp: sql`${users.xp} + ${xpEarned}`,
          upgradesAttemptedCount: sql`${users.upgradesAttemptedCount} + 1`,
          upgradesWonCount: won
            ? sql`${users.upgradesWonCount} + 1`
            : users.upgradesWonCount,
        })
        .where(eq(users.id, user.id))
        .returning();

      if (won) {
        await tx.insert(liveDrops).values({
          userId: user.id,
          username: updatedUser.username,
          userRole: updatedUser.role,
          skinId: targetSkin.id,
          source: "upgrade",
          caseName: "Upgrader",
          multiplier,
        });
      }

      return {
        kind: "ok" as const,
        won,
        roll,
        chance,
        multiplier,
        direction,
        xpEarned,
        newInventoryId,
        targetSkin: {
          id: targetSkin.id,
          slug: targetSkin.slug,
          name: targetSkin.name,
          nameRu: targetSkin.nameRu,
          nameUk: targetSkin.nameUk,
          rarity: targetSkin.rarity,
          price: targetSkin.price,
          isWinter: targetSkin.isWinter,
          collection: targetSkin.collection,
        },
        user: sanitizeUser(updatedUser),
      };
    });

    if (result.kind === "err") {
      return Response.json({ error: result.message }, { status: result.status });
    }

    return Response.json(result);
  } catch (err) {
    console.error("Upgrader error:", err);
    return Response.json({ error: "Upgrade failed" }, { status: 500 });
  }
}

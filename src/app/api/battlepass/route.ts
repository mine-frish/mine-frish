import { db } from "@/db";
import { battlePassClaims, battlePassTiers, questClaims, skins } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { ensureSeeded } from "@/db/seed-core";
import { WINTER_QUESTS } from "@/lib/quests";
import type { BattlePassTierDTO, QuestDTO, SkinDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();
    const user = await getCurrentUser();
    const tiers = await db
      .select()
      .from(battlePassTiers)
      .orderBy(asc(battlePassTiers.tier));
    const allSkins = await db.select().from(skins);
    const skinMap = new Map<number, SkinDTO>(
      allSkins.map((s) => [
        s.id,
        {
          id: s.id,
          slug: s.slug,
          name: s.name,
          nameRu: s.nameRu,
          nameUk: s.nameUk,
          rarity: s.rarity,
          price: s.price,
          isWinter: s.isWinter,
          collection: s.collection,
        },
      ])
    );

    const claimSet = new Set<string>();
    const claimedQuests = new Set<string>();
    if (user) {
      const claims = await db
        .select()
        .from(battlePassClaims)
        .where(eq(battlePassClaims.userId, user.id));
      for (const c of claims) {
        claimSet.add(`${c.tier}:${c.track}`);
      }
      const qClaims = await db
        .select()
        .from(questClaims)
        .where(eq(questClaims.userId, user.id));
      for (const q of qClaims) {
        claimedQuests.add(q.questKey);
      }
    }

    const tierDtos: BattlePassTierDTO[] = tiers.map((t) => ({
      tier: t.tier,
      xpRequired: t.xpRequired,
      freeRewardType: t.freeRewardType as "coins" | "skin",
      freeRewardValue: t.freeRewardValue,
      freeSkin:
        t.freeRewardType === "skin" ? skinMap.get(t.freeRewardValue) ?? null : null,
      freeClaimed: claimSet.has(`${t.tier}:free`),
      premiumRewardType: t.premiumRewardType as "coins" | "skin",
      premiumRewardValue: t.premiumRewardValue,
      premiumSkin:
        t.premiumRewardType === "skin"
          ? skinMap.get(t.premiumRewardValue) ?? null
          : null,
      premiumClaimed: claimSet.has(`${t.tier}:premium`),
    }));

    const quests: QuestDTO[] = WINTER_QUESTS.map((q) => {
      const progress = user ? Math.min(q.target, q.getProgress(user)) : 0;
      return {
        key: q.key,
        title: q.title,
        xpReward: q.xpReward,
        coinsReward: q.coinsReward,
        progress,
        target: q.target,
        completed: progress >= q.target,
        claimed: claimedQuests.has(q.key),
      };
    });

    return Response.json({ tiers: tierDtos, quests });
  } catch (err) {
    console.error("GET /api/battlepass error:", err);
    return Response.json({ error: "Failed to load Battle Pass" }, { status: 500 });
  }
}

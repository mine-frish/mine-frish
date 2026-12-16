import { z } from "zod";
import { db } from "@/db";
import { caseItems, cases, liveDrops, skins, userInventory, users } from "@/db/schema";
import { and, eq, gte, sql } from "drizzle-orm";
import { requireUser, sanitizeUser, secureRandomInt } from "@/lib/auth";
import { isCaseCurrentlyOpen } from "@/lib/utils";
import { ensureSeeded } from "@/db/seed-core";

export const dynamic = "force-dynamic";

const schema = z.object({
  count: z.number().int().min(1).max(3).optional().default(1),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  await ensureSeeded();
  const { user, error } = await requireUser();
  if (error || !user) return error!;

  const { slug } = await context.params;
  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid count (1-3)" }, { status: 400 });
  }
  const count = parsed.data.count;

  try {
    const outcome = await db.transaction(async (tx) => {
      const [foundCase] = await tx
        .select()
        .from(cases)
        .where(eq(cases.slug, slug))
        .limit(1);

      if (!foundCase) {
        return { kind: "err" as const, status: 404, message: "Case not found" };
      }

      if (!isCaseCurrentlyOpen(foundCase)) {
        return {
          kind: "err" as const,
          status: 403,
          message: "This winter event case is currently closed",
        };
      }

      const poolRows = await tx
        .select({ weight: caseItems.weight, skin: skins })
        .from(caseItems)
        .innerJoin(skins, eq(caseItems.skinId, skins.id))
        .where(eq(caseItems.caseId, foundCase.id));

      if (poolRows.length === 0) {
        return { kind: "err" as const, status: 400, message: "Case has no items" };
      }

      const totalCost = foundCase.price * count;
      const xpPerOpen = Math.max(40, Math.min(250, Math.round(foundCase.price * 0.14)));
      const totalXp = xpPerOpen * count;

      const [debitedUser] = await tx
        .update(users)
        .set({
          balance: sql`${users.balance} - ${totalCost}`,
          xp: sql`${users.xp} + ${totalXp}`,
          casesOpenedCount: sql`${users.casesOpenedCount} + ${count}`,
        })
        .where(and(eq(users.id, user.id), gte(users.balance, totalCost)))
        .returning();

      if (!debitedUser) {
        return {
          kind: "err" as const,
          status: 400,
          message: "Not enough Frost Coins",
        };
      }

      const totalWeight = poolRows.reduce((s, r) => s + r.weight, 0);
      const wins: Array<{
        inventoryId: number;
        skin: typeof skins.$inferSelect;
      }> = [];

      for (let i = 0; i < count; i++) {
        let roll = secureRandomInt(totalWeight);
        let picked = poolRows[0].skin;
        for (const row of poolRows) {
          roll -= row.weight;
          if (roll < 0) {
            picked = row.skin;
            break;
          }
        }

        const [invRow] = await tx
          .insert(userInventory)
          .values({
            userId: user.id,
            skinId: picked.id,
            source: "case",
          })
          .returning({ id: userInventory.id });

        await tx.insert(liveDrops).values({
          userId: user.id,
          username: debitedUser.username,
          userRole: debitedUser.role,
          skinId: picked.id,
          source: "case",
          caseName: foundCase.name,
        });

        wins.push({ inventoryId: invRow.id, skin: picked });
      }

      return {
        kind: "ok" as const,
        user: sanitizeUser(debitedUser),
        xpEarned: totalXp,
        totalCost,
        wins: wins.map((w) => ({
          inventoryId: w.inventoryId,
          skin: {
            id: w.skin.id,
            slug: w.skin.slug,
            name: w.skin.name,
            nameRu: w.skin.nameRu,
            nameUk: w.skin.nameUk,
            rarity: w.skin.rarity,
            price: w.skin.price,
            isWinter: w.skin.isWinter,
            collection: w.skin.collection,
          },
        })),
      };
    });

    if (outcome.kind === "err") {
      return Response.json({ error: outcome.message }, { status: outcome.status });
    }

    return Response.json({
      user: outcome.user,
      xpEarned: outcome.xpEarned,
      totalCost: outcome.totalCost,
      wins: outcome.wins,
    });
  } catch (err) {
    console.error("POST /api/cases/[slug]/open error:", err);
    return Response.json({ error: "Failed to open case" }, { status: 500 });
  }
}

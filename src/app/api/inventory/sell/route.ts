import { z } from "zod";
import { db } from "@/db";
import { skins, userInventory, users } from "@/db/schema";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { requireUser, sanitizeUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const schema = z.object({
  inventoryIds: z.array(z.number().int().positive()).min(1).max(200),
});

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error || !user) return error!;

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Select at least one item" }, { status: 400 });
  }

  const uniqueIds = Array.from(new Set(parsed.data.inventoryIds));

  try {
    const result = await db.transaction(async (tx) => {
      const owned = await tx
        .select({
          id: userInventory.id,
          price: skins.price,
        })
        .from(userInventory)
        .innerJoin(skins, eq(userInventory.skinId, skins.id))
        .where(
          and(
            eq(userInventory.userId, user.id),
            inArray(userInventory.id, uniqueIds),
            isNull(userInventory.lockedInTradeId)
          )
        );

      if (owned.length === 0) {
        return { kind: "err" as const, status: 404, message: "No sellable items found" };
      }

      const sellIds = owned.map((o) => o.id);
      const totalEarned = owned.reduce((acc, o) => acc + o.price, 0);

      await tx.delete(userInventory).where(inArray(userInventory.id, sellIds));

      const [updatedUser] = await tx
        .update(users)
        .set({ balance: sql`${users.balance} + ${totalEarned}` })
        .where(eq(users.id, user.id))
        .returning();

      return {
        kind: "ok" as const,
        soldCount: sellIds.length,
        earned: totalEarned,
        user: sanitizeUser(updatedUser),
      };
    });

    if (result.kind === "err") {
      return Response.json({ error: result.message }, { status: result.status });
    }

    return Response.json(result);
  } catch (err) {
    console.error("Sell inventory error:", err);
    return Response.json({ error: "Failed to sell items" }, { status: 500 });
  }
}

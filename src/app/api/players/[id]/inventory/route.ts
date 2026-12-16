import { db } from "@/db";
import { skins, userInventory } from "@/db/schema";
import { and, desc, eq, isNull } from "drizzle-orm";
import type { InventoryItemDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const userId = Number(id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return Response.json({ error: "Invalid player ID" }, { status: 400 });
  }

  const rows = await db
    .select({
      id: userInventory.id,
      source: userInventory.source,
      lockedInTradeId: userInventory.lockedInTradeId,
      acquiredAt: userInventory.acquiredAt,
      skin: skins,
    })
    .from(userInventory)
    .innerJoin(skins, eq(userInventory.skinId, skins.id))
    .where(and(eq(userInventory.userId, userId), isNull(userInventory.lockedInTradeId)))
    .orderBy(desc(skins.price), desc(userInventory.id));

  const items: InventoryItemDTO[] = rows.map((r) => ({
    id: r.id,
    source: r.source,
    lockedInTradeId: r.lockedInTradeId,
    acquiredAt: r.acquiredAt.toISOString(),
    skin: {
      id: r.skin.id,
      slug: r.skin.slug,
      name: r.skin.name,
      nameRu: r.skin.nameRu,
      nameUk: r.skin.nameUk,
      rarity: r.skin.rarity,
      price: r.skin.price,
      isWinter: r.skin.isWinter,
      collection: r.skin.collection,
    },
  }));

  return Response.json({ items });
}

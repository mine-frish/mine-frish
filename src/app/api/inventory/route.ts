import { db } from "@/db";
import { skins, userInventory } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import type { InventoryItemDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, error } = await requireUser();
  if (error || !user) return error!;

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
    .where(eq(userInventory.userId, user.id))
    .orderBy(desc(userInventory.acquiredAt), desc(userInventory.id));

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

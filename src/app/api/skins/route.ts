import { db } from "@/db";
import { skins } from "@/db/schema";
import { asc } from "drizzle-orm";
import { ensureSeeded } from "@/db/seed-core";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureSeeded();
  const rows = await db.select().from(skins).orderBy(asc(skins.price));
  return Response.json({
    skins: rows.map((s) => ({
      id: s.id,
      slug: s.slug,
      name: s.name,
      nameRu: s.nameRu,
      nameUk: s.nameUk,
      rarity: s.rarity,
      price: s.price,
      isWinter: s.isWinter,
      collection: s.collection,
    })),
  });
}

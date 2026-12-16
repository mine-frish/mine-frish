import { db } from "@/db";
import { caseItems, cases, skins } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { ensureSeeded } from "@/db/seed-core";
import { isCaseCurrentlyOpen } from "@/lib/utils";
import type { CaseDetailDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    await ensureSeeded();
    const { slug } = await context.params;
    const [found] = await db
      .select()
      .from(cases)
      .where(eq(cases.slug, slug))
      .limit(1);

    if (!found) {
      return Response.json({ error: "Case not found" }, { status: 404 });
    }

    const rows = await db
      .select({
        id: caseItems.id,
        weight: caseItems.weight,
        skin: skins,
      })
      .from(caseItems)
      .innerJoin(skins, eq(caseItems.skinId, skins.id))
      .where(eq(caseItems.caseId, found.id))
      .orderBy(desc(skins.price));

    const totalWeight = rows.reduce((acc, r) => acc + r.weight, 0) || 1;

    const dto: CaseDetailDTO = {
      id: found.id,
      slug: found.slug,
      name: found.name,
      nameRu: found.nameRu,
      nameUk: found.nameUk,
      description: found.description,
      descriptionRu: found.descriptionRu,
      descriptionUk: found.descriptionUk,
      category: found.category,
      price: found.price,
      imageUrl: found.imageUrl,
      imageFilter: found.imageFilter,
      accentColor: found.accentColor,
      isWinterEvent: found.isWinterEvent,
      isOpen: found.isOpen,
      isCurrentlyOpen: isCaseCurrentlyOpen(found),
      eventClosesAt: found.eventClosesAt ? found.eventClosesAt.toISOString() : null,
      sortOrder: found.sortOrder,
      badge: found.badge,
      items: rows.map((r) => ({
        id: r.id,
        weight: r.weight,
        chance: Math.round((r.weight / totalWeight) * 10000) / 100,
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
      })),
    };

    return Response.json({ case: dto, serverTime: new Date().toISOString() });
  } catch (err) {
    console.error("GET /api/cases/[slug] error:", err);
    return Response.json({ error: "Failed to load case" }, { status: 500 });
  }
}

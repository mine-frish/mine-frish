import { db } from "@/db";
import { caseItems, cases, skins } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { ensureSeeded } from "@/db/seed-core";
import { isCaseCurrentlyOpen } from "@/lib/utils";
import type { CaseDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();
    const allCases = await db.select().from(cases).orderBy(asc(cases.sortOrder));
    const allItems = await db
      .select({
        caseId: caseItems.caseId,
        price: skins.price,
        slug: skins.slug,
      })
      .from(caseItems)
      .innerJoin(skins, eq(caseItems.skinId, skins.id));

    const metaMap = new Map<
      number,
      { count: number; maxPrice: number; topSkinSlug: string }
    >();
    for (const row of allItems) {
      const cur = metaMap.get(row.caseId);
      if (!cur) {
        metaMap.set(row.caseId, {
          count: 1,
          maxPrice: row.price,
          topSkinSlug: row.slug,
        });
      } else {
        cur.count += 1;
        if (row.price > cur.maxPrice) {
          cur.maxPrice = row.price;
          cur.topSkinSlug = row.slug;
        }
      }
    }

    const dto: CaseDTO[] = allCases.map((c) => {
      const meta = metaMap.get(c.id);
      return {
        id: c.id,
        slug: c.slug,
        name: c.name,
        nameRu: c.nameRu,
        nameUk: c.nameUk,
        description: c.description,
        descriptionRu: c.descriptionRu,
        descriptionUk: c.descriptionUk,
        category: c.category,
        price: c.price,
        imageUrl: c.imageUrl,
        imageFilter: c.imageFilter,
        accentColor: c.accentColor,
        isWinterEvent: c.isWinterEvent,
        isOpen: c.isOpen,
        isCurrentlyOpen: isCaseCurrentlyOpen(c),
        eventClosesAt: c.eventClosesAt ? c.eventClosesAt.toISOString() : null,
        sortOrder: c.sortOrder,
        badge: c.badge,
        itemsCount: meta?.count ?? 0,
        maxPrice: meta?.maxPrice ?? 0,
        topSkinSlug: meta?.topSkinSlug ?? "frozen-steve",
      };
    });

    return Response.json({ cases: dto, serverTime: new Date().toISOString() });
  } catch (err) {
    console.error("GET /api/cases error:", err);
    return Response.json({ error: "Failed to load cases" }, { status: 500 });
  }
}

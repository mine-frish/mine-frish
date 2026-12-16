import { db } from "@/db";
import { liveDrops, skins } from "@/db/schema";
import { desc, eq, gte } from "drizzle-orm";
import { ensureSeeded } from "@/db/seed-core";
import type { LiveDropDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await ensureSeeded();
    const url = new URL(req.url);
    const mode = url.searchParams.get("mode") === "top" ? "top" : "all";
    const limit = Math.min(40, Math.max(5, Number(url.searchParams.get("limit") ?? 22)));

    const baseQuery = db
      .select({
        id: liveDrops.id,
        userId: liveDrops.userId,
        username: liveDrops.username,
        userRole: liveDrops.userRole,
        source: liveDrops.source,
        caseName: liveDrops.caseName,
        multiplier: liveDrops.multiplier,
        createdAt: liveDrops.createdAt,
        skin: skins,
      })
      .from(liveDrops)
      .innerJoin(skins, eq(liveDrops.skinId, skins.id));

    const rows =
      mode === "top"
        ? await baseQuery
            .where(gte(skins.price, 2000))
            .orderBy(desc(skins.price), desc(liveDrops.id))
            .limit(limit)
        : await baseQuery.orderBy(desc(liveDrops.id)).limit(limit);

    const drops: LiveDropDTO[] = rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      username: r.username,
      userRole: r.userRole,
      source: r.source as "case" | "upgrade" | "battlepass",
      caseName: r.caseName,
      multiplier: r.multiplier,
      createdAt: r.createdAt.toISOString(),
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

    return Response.json({ drops });
  } catch (err) {
    console.error("GET /api/drops error:", err);
    return Response.json({ drops: [] });
  }
}

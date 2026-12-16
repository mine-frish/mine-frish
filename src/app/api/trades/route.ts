import { z } from "zod";
import { db } from "@/db";
import { skins, tradeItems, trades, userInventory, users } from "@/db/schema";
import { and, desc, eq, inArray, isNull, or } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import type { TradeDTO, TradeItemDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, error } = await requireUser();
  if (error || !user) return error!;

  const tradeRows = await db
    .select()
    .from(trades)
    .where(or(eq(trades.senderId, user.id), eq(trades.receiverId, user.id)))
    .orderBy(desc(trades.id))
    .limit(60);

  if (tradeRows.length === 0) {
    return Response.json({ trades: [] });
  }

  const userIds = Array.from(
    new Set(tradeRows.flatMap((t) => [t.senderId, t.receiverId]))
  );
  const tradeIds = tradeRows.map((t) => t.id);

  const userRows = await db
    .select({
      id: users.id,
      username: users.username,
      avatarSkinSlug: users.avatarSkinSlug,
      role: users.role,
    })
    .from(users)
    .where(inArray(users.id, userIds));
  const userMap = new Map(userRows.map((u) => [u.id, u]));

  const itemRows = await db
    .select({
      id: tradeItems.id,
      tradeId: tradeItems.tradeId,
      inventoryId: tradeItems.inventoryId,
      side: tradeItems.side,
      skin: skins,
    })
    .from(tradeItems)
    .innerJoin(skins, eq(tradeItems.skinId, skins.id))
    .where(inArray(tradeItems.tradeId, tradeIds));

  const itemsByTrade = new Map<number, TradeItemDTO[]>();
  for (const r of itemRows) {
    const list = itemsByTrade.get(r.tradeId) ?? [];
    list.push({
      id: r.id,
      inventoryId: r.inventoryId,
      side: r.side as "sender" | "receiver",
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
    });
    itemsByTrade.set(r.tradeId, list);
  }

  const dto: TradeDTO[] = tradeRows.map((t) => {
    const s = userMap.get(t.senderId);
    const r = userMap.get(t.receiverId);
    return {
      id: t.id,
      senderId: t.senderId,
      senderUsername: s?.username ?? "Unknown",
      senderAvatar: s?.avatarSkinSlug ?? "frozen-steve",
      senderRole: s?.role ?? "user",
      receiverId: t.receiverId,
      receiverUsername: r?.username ?? "Unknown",
      receiverAvatar: r?.avatarSkinSlug ?? "frozen-steve",
      receiverRole: r?.role ?? "user",
      senderCoins: t.senderCoins,
      receiverCoins: t.receiverCoins,
      note: t.note,
      status: t.status as TradeDTO["status"],
      createdAt: t.createdAt.toISOString(),
      resolvedAt: t.resolvedAt ? t.resolvedAt.toISOString() : null,
      items: itemsByTrade.get(t.id) ?? [],
    };
  });

  return Response.json({ trades: dto });
}

const createSchema = z.object({
  receiverId: z.number().int().positive(),
  senderInventoryIds: z.array(z.number().int().positive()).max(12).default([]),
  receiverInventoryIds: z.array(z.number().int().positive()).max(12).default([]),
  senderCoins: z.number().int().min(0).max(1000000).default(0),
  receiverCoins: z.number().int().min(0).max(1000000).default(0),
  note: z.string().trim().max(160).default(""),
});

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error || !user) return error!;

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid trade offer" }, { status: 400 });
  }

  const { receiverId, senderCoins, receiverCoins, note } = parsed.data;
  const senderInvIds = Array.from(new Set(parsed.data.senderInventoryIds));
  const receiverInvIds = Array.from(new Set(parsed.data.receiverInventoryIds));

  if (receiverId === user.id) {
    return Response.json({ error: "Cannot trade with yourself" }, { status: 400 });
  }

  if (
    senderInvIds.length === 0 &&
    receiverInvIds.length === 0 &&
    senderCoins === 0 &&
    receiverCoins === 0
  ) {
    return Response.json({ error: "Add at least one skin or coin amount" }, { status: 400 });
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [senderRow] = await tx
        .select()
        .from(users)
        .where(eq(users.id, user.id))
        .limit(1);
      const [receiverRow] = await tx
        .select()
        .from(users)
        .where(eq(users.id, receiverId))
        .limit(1);

      if (!senderRow || !receiverRow || receiverRow.isBanned) {
        return { kind: "err" as const, status: 404, message: "Player not found" };
      }

      if (senderCoins > senderRow.balance) {
        return { kind: "err" as const, status: 400, message: "Not enough Frost Coins" };
      }

      let senderItems: Array<{ id: number; skinId: number }> = [];
      if (senderInvIds.length > 0) {
        senderItems = await tx
          .select({ id: userInventory.id, skinId: userInventory.skinId })
          .from(userInventory)
          .where(
            and(
              eq(userInventory.userId, user.id),
              inArray(userInventory.id, senderInvIds),
              isNull(userInventory.lockedInTradeId)
            )
          );
        if (senderItems.length !== senderInvIds.length) {
          return {
            kind: "err" as const,
            status: 400,
            message: "Some of your selected skins are unavailable",
          };
        }
      }

      let receiverItems: Array<{ id: number; skinId: number }> = [];
      if (receiverInvIds.length > 0) {
        receiverItems = await tx
          .select({ id: userInventory.id, skinId: userInventory.skinId })
          .from(userInventory)
          .where(
            and(
              eq(userInventory.userId, receiverId),
              inArray(userInventory.id, receiverInvIds),
              isNull(userInventory.lockedInTradeId)
            )
          );
        if (receiverItems.length !== receiverInvIds.length) {
          return {
            kind: "err" as const,
            status: 400,
            message: "Some requested skins are no longer available",
          };
        }
      }

      const [createdTrade] = await tx
        .insert(trades)
        .values({
          senderId: user.id,
          receiverId,
          senderCoins,
          receiverCoins,
          note,
          status: "pending",
        })
        .returning();

      if (senderItems.length > 0) {
        await tx.insert(tradeItems).values(
          senderItems.map((it) => ({
            tradeId: createdTrade.id,
            inventoryId: it.id,
            skinId: it.skinId,
            side: "sender",
          }))
        );
        await tx
          .update(userInventory)
          .set({ lockedInTradeId: createdTrade.id })
          .where(inArray(userInventory.id, senderInvIds));
      }

      if (receiverItems.length > 0) {
        await tx.insert(tradeItems).values(
          receiverItems.map((it) => ({
            tradeId: createdTrade.id,
            inventoryId: it.id,
            skinId: it.skinId,
            side: "receiver",
          }))
        );
      }

      return { kind: "ok" as const, tradeId: createdTrade.id };
    });

    if (result.kind === "err") {
      return Response.json({ error: result.message }, { status: result.status });
    }
    return Response.json(result, { status: 201 });
  } catch (err) {
    console.error("Create trade error:", err);
    return Response.json({ error: "Failed to create trade" }, { status: 500 });
  }
}

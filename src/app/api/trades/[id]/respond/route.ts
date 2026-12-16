import { z } from "zod";
import { db } from "@/db";
import { tradeItems, trades, userInventory, users } from "@/db/schema";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const schema = z.object({
  action: z.enum(["accept", "decline", "cancel"]),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireUser();
  if (error || !user) return error!;

  const { id } = await context.params;
  const tradeId = Number(id);
  if (!Number.isInteger(tradeId) || tradeId <= 0) {
    return Response.json({ error: "Invalid trade ID" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid action" }, { status: 400 });
  }
  const { action } = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const [trade] = await tx
        .select()
        .from(trades)
        .where(eq(trades.id, tradeId))
        .limit(1);

      if (!trade) {
        return { kind: "err" as const, status: 404, message: "Trade not found" };
      }

      if (trade.status !== "pending") {
        return { kind: "err" as const, status: 409, message: "Trade is already resolved" };
      }

      if (action === "cancel") {
        if (trade.senderId !== user.id) {
          return { kind: "err" as const, status: 403, message: "Only sender can cancel" };
        }
        await tx
          .update(userInventory)
          .set({ lockedInTradeId: null })
          .where(eq(userInventory.lockedInTradeId, trade.id));
        await tx
          .update(trades)
          .set({ status: "cancelled", resolvedAt: new Date() })
          .where(eq(trades.id, trade.id));
        return { kind: "ok" as const, status: "cancelled" };
      }

      if (action === "decline") {
        if (trade.receiverId !== user.id) {
          return { kind: "err" as const, status: 403, message: "Only receiver can decline" };
        }
        await tx
          .update(userInventory)
          .set({ lockedInTradeId: null })
          .where(eq(userInventory.lockedInTradeId, trade.id));
        await tx
          .update(trades)
          .set({ status: "declined", resolvedAt: new Date() })
          .where(eq(trades.id, trade.id));
        return { kind: "ok" as const, status: "declined" };
      }

      // action === 'accept'
      if (trade.receiverId !== user.id) {
        return { kind: "err" as const, status: 403, message: "Only receiver can accept" };
      }

      const [sender] = await tx
        .select()
        .from(users)
        .where(eq(users.id, trade.senderId))
        .limit(1);
      const [receiver] = await tx
        .select()
        .from(users)
        .where(eq(users.id, trade.receiverId))
        .limit(1);

      if (!sender || !receiver) {
        return { kind: "err" as const, status: 404, message: "User missing" };
      }

      if (sender.balance < trade.senderCoins) {
        return {
          kind: "err" as const,
          status: 400,
          message: "Sender no longer has enough Frost Coins",
        };
      }
      if (receiver.balance < trade.receiverCoins) {
        return {
          kind: "err" as const,
          status: 400,
          message: "You do not have enough Frost Coins",
        };
      }

      const items = await tx
        .select()
        .from(tradeItems)
        .where(eq(tradeItems.tradeId, trade.id));

      const senderItemIds = items
        .filter((i) => i.side === "sender")
        .map((i) => i.inventoryId)
        .filter((v): v is number => v !== null);
      const receiverItemIds = items
        .filter((i) => i.side === "receiver")
        .map((i) => i.inventoryId)
        .filter((v): v is number => v !== null);

      const expectedSender = items.filter((i) => i.side === "sender").length;
      const expectedReceiver = items.filter((i) => i.side === "receiver").length;

      if (senderItemIds.length !== expectedSender) {
        return { kind: "err" as const, status: 400, message: "Sender item no longer exists" };
      }
      if (receiverItemIds.length !== expectedReceiver) {
        return { kind: "err" as const, status: 400, message: "Requested item no longer exists" };
      }

      if (senderItemIds.length > 0) {
        const verifiedSender = await tx
          .select({ id: userInventory.id })
          .from(userInventory)
          .where(
            and(
              inArray(userInventory.id, senderItemIds),
              eq(userInventory.userId, sender.id),
              eq(userInventory.lockedInTradeId, trade.id)
            )
          );
        if (verifiedSender.length !== senderItemIds.length) {
          return { kind: "err" as const, status: 400, message: "Sender items unavailable" };
        }
      }

      if (receiverItemIds.length > 0) {
        const verifiedReceiver = await tx
          .select({ id: userInventory.id })
          .from(userInventory)
          .where(
            and(
              inArray(userInventory.id, receiverItemIds),
              eq(userInventory.userId, receiver.id),
              isNull(userInventory.lockedInTradeId)
            )
          );
        if (verifiedReceiver.length !== receiverItemIds.length) {
          return {
            kind: "err" as const,
            status: 400,
            message: "Some of your requested items were sold or locked in another trade",
          };
        }
      }

      // Transfer skins
      if (senderItemIds.length > 0) {
        await tx
          .update(userInventory)
          .set({ userId: receiver.id, lockedInTradeId: null, source: "trade" })
          .where(inArray(userInventory.id, senderItemIds));
      }
      if (receiverItemIds.length > 0) {
        await tx
          .update(userInventory)
          .set({ userId: sender.id, lockedInTradeId: null, source: "trade" })
          .where(inArray(userInventory.id, receiverItemIds));
      }

      // Transfer virtual coins + grant +120 XP & trade count
      const netSenderDelta = trade.receiverCoins - trade.senderCoins;
      const netReceiverDelta = trade.senderCoins - trade.receiverCoins;

      await tx
        .update(users)
        .set({
          balance: sql`${users.balance} + ${netSenderDelta}`,
          xp: sql`${users.xp} + 120`,
          tradesCompletedCount: sql`${users.tradesCompletedCount} + 1`,
        })
        .where(eq(users.id, sender.id));

      await tx
        .update(users)
        .set({
          balance: sql`${users.balance} + ${netReceiverDelta}`,
          xp: sql`${users.xp} + 120`,
          tradesCompletedCount: sql`${users.tradesCompletedCount} + 1`,
        })
        .where(eq(users.id, receiver.id));

      await tx
        .update(trades)
        .set({ status: "accepted", resolvedAt: new Date() })
        .where(eq(trades.id, trade.id));

      return { kind: "ok" as const, status: "accepted" };
    });

    if (result.kind === "err") {
      return Response.json({ error: result.message }, { status: result.status });
    }
    return Response.json(result);
  } catch (err) {
    console.error("Trade respond error:", err);
    return Response.json({ error: "Failed to update trade" }, { status: 500 });
  }
}

import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { requirePermission } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

const schema = z.object({
  mode: z.enum(["deduct", "add", "set"]),
  amount: z.number().int().min(0).max(10000000),
  reason: z.string().trim().max(200).optional().default(""),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requirePermission("can_edit_balance");
  if (error || !user) return error!;

  const { id } = await context.params;
  const targetId = Number(id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    return Response.json({ error: "Invalid user ID" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid balance adjustment" }, { status: 400 });
  }

  const { mode, amount, reason } = parsed.data;
  if ((mode === "deduct" || mode === "add") && amount <= 0) {
    return Response.json({ error: "Amount must be greater than 0" }, { status: 400 });
  }

  const [target] = await db
    .select()
    .from(users)
    .where(eq(users.id, targetId))
    .limit(1);

  if (!target) {
    return Response.json({ error: "User not found" }, { status: 404 });
  }

  // Non-owner admin cannot modify Owner's balance
  if (target.role === "owner" && user.role !== "owner") {
    return Response.json({ error: "Cannot modify the Owner's balance" }, { status: 403 });
  }

  let updatedRow: typeof users.$inferSelect;
  if (mode === "deduct") {
    const [u] = await db
      .update(users)
      .set({ balance: sql`GREATEST(0, ${users.balance} - ${amount})` })
      .where(eq(users.id, targetId))
      .returning();
    updatedRow = u;
  } else if (mode === "add") {
    const [u] = await db
      .update(users)
      .set({ balance: sql`${users.balance} + ${amount}` })
      .where(eq(users.id, targetId))
      .returning();
    updatedRow = u;
  } else {
    const [u] = await db
      .update(users)
      .set({ balance: amount })
      .where(eq(users.id, targetId))
      .returning();
    updatedRow = u;
  }

  await recordAuditLog({
    actorId: user.id,
    actorUsername: user.username,
    action: `BALANCE_${mode.toUpperCase()}`,
    targetType: "user",
    targetId: target.id,
    targetLabel: target.username,
    details: `${target.balance} → ${updatedRow.balance} FC (${mode} ${amount})${reason ? ` · ${reason}` : ""}`,
  });

  return Response.json({
    id: updatedRow.id,
    balance: updatedRow.balance,
    previousBalance: target.balance,
  });
}

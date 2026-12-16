import { z } from "zod";
import { db } from "@/db";
import { promoCodes } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { requirePermission } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

const schema = z.object({
  isActive: z.boolean(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requirePermission("can_manage_promos");
  if (error || !user) return error!;

  const { id } = await context.params;
  const promoId = Number(id);
  if (!Number.isInteger(promoId) || promoId <= 0) {
    return Response.json({ error: "Invalid promo ID" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  const [updated] = await db
    .update(promoCodes)
    .set({ isActive: parsed.data.isActive })
    .where(and(eq(promoCodes.id, promoId), eq(promoCodes.isSecret, false)))
    .returning();

  if (!updated) {
    return Response.json({ error: "Promo not found" }, { status: 404 });
  }

  await recordAuditLog({
    actorId: user.id,
    actorUsername: user.username,
    action: parsed.data.isActive ? "PROMO_ENABLED" : "PROMO_DISABLED",
    targetType: "promo",
    targetId: updated.id,
    targetLabel: updated.code.toUpperCase(),
    details: parsed.data.isActive ? "Promo activated" : "Promo disabled",
  });

  return Response.json({ id: updated.id, isActive: updated.isActive });
}

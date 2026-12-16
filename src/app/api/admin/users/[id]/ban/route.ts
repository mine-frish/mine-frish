import { z } from "zod";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requirePermission } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

const schema = z.object({
  isBanned: z.boolean(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requirePermission("can_manage_users");
  if (error || !user) return error!;

  const { id } = await context.params;
  const targetId = Number(id);
  if (!Number.isInteger(targetId) || targetId <= 0 || targetId === user.id) {
    return Response.json({ error: "Invalid target user" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  const [target] = await db
    .select()
    .from(users)
    .where(eq(users.id, targetId))
    .limit(1);

  if (!target) {
    return Response.json({ error: "User not found" }, { status: 404 });
  }
  if (target.role === "owner") {
    return Response.json({ error: "Cannot ban an Owner" }, { status: 403 });
  }
  if (target.role === "admin" && user.role !== "owner") {
    return Response.json({ error: "Only Owner can ban an Admin" }, { status: 403 });
  }

  const [updated] = await db
    .update(users)
    .set({ isBanned: parsed.data.isBanned })
    .where(eq(users.id, targetId))
    .returning();

  if (parsed.data.isBanned) {
    await db.delete(sessions).where(eq(sessions.userId, targetId));
  }

  await recordAuditLog({
    actorId: user.id,
    actorUsername: user.username,
    action: parsed.data.isBanned ? "USER_BANNED" : "USER_UNBANNED",
    targetType: "user",
    targetId: updated.id,
    targetLabel: updated.username,
    details: parsed.data.isBanned ? "Account suspended & sessions revoked" : "Account restored",
  });

  return Response.json({ id: updated.id, isBanned: updated.isBanned });
}

import { z } from "zod";
import { db } from "@/db";
import { DEFAULT_PERMISSIONS, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { normalizePermissions, requirePermission } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

const schema = z.object({
  role: z.enum(["user", "admin"]),
  permissions: z
    .object({
      can_manage_cases: z.boolean().default(false),
      can_edit_balance: z.boolean().default(false),
      can_manage_promos: z.boolean().default(false),
      can_view_logs: z.boolean().default(false),
      can_manage_users: z.boolean().default(false),
    })
    .optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  // STRICTLY OWNER ONLY! Regular admins can NEVER appoint admins or edit permissions.
  const { user, error } = await requirePermission("owner_only");
  if (error || !user) return error!;

  const { id } = await context.params;
  const targetId = Number(id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    return Response.json({ error: "Invalid user ID" }, { status: 400 });
  }

  if (targetId === user.id) {
    return Response.json({ error: "Cannot change your own Owner role" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid role payload" }, { status: 400 });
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
    return Response.json({ error: "Cannot demote another Owner" }, { status: 403 });
  }

  const newRole = parsed.data.role;
  const newPerms =
    newRole === "admin"
      ? normalizePermissions("admin", parsed.data.permissions ?? target.permissions)
      : { ...DEFAULT_PERMISSIONS };

  const [updated] = await db
    .update(users)
    .set({
      role: newRole,
      permissions: newPerms,
      // Safety: non-owners can never stay on 'uk'
      locale: target.locale === "uk" ? "ru" : target.locale,
    })
    .where(eq(users.id, targetId))
    .returning();

  const activeFlags = Object.entries(newPerms)
    .filter(([, v]) => v)
    .map(([k]) => k)
    .join(", ");

  await recordAuditLog({
    actorId: user.id,
    actorUsername: user.username,
    action: newRole === "admin" ? "STAFF_UPDATE_ADMIN" : "STAFF_DEMOTE_USER",
    targetType: "user",
    targetId: updated.id,
    targetLabel: updated.username,
    details:
      newRole === "admin"
        ? `Role: admin · Permissions: ${activeFlags || "none"}`
        : "Demoted to player",
  });

  return Response.json({
    id: updated.id,
    role: updated.role,
    permissions: newPerms,
  });
}

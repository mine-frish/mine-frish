import { db } from "@/db";
import { adminAuditLogs } from "@/db/schema";
import { desc } from "drizzle-orm";
import { requirePermission } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, error } = await requirePermission("can_view_logs");
  if (error || !user) return error!;

  const rows = await db
    .select()
    .from(adminAuditLogs)
    .orderBy(desc(adminAuditLogs.id))
    .limit(100);

  return Response.json({
    logs: rows.map((l) => ({
      id: l.id,
      actorUsername: l.actorUsername,
      action: l.action,
      targetType: l.targetType,
      targetId: l.targetId,
      targetLabel: l.targetLabel,
      details: l.details,
      createdAt: l.createdAt.toISOString(),
    })),
  });
}

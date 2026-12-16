import { db } from "@/db";
import { adminAuditLogs } from "@/db/schema";

export async function recordAuditLog(params: {
  actorId: number;
  actorUsername: string;
  action: string;
  targetType: string;
  targetId: string | number;
  targetLabel?: string;
  details?: string;
}) {
  await db.insert(adminAuditLogs).values({
    actorId: params.actorId,
    actorUsername: params.actorUsername,
    action: params.action,
    targetType: params.targetType,
    targetId: String(params.targetId),
    targetLabel: params.targetLabel ?? "",
    details: params.details ?? "",
  });
}

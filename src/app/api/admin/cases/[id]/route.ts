import { z } from "zod";
import { db } from "@/db";
import { cases } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requirePermission } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { isCaseCurrentlyOpen } from "@/lib/utils";

export const dynamic = "force-dynamic";

const schema = z.object({
  action: z.enum(["open_1h", "open_2h", "open_always", "close"]),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requirePermission("can_manage_cases");
  if (error || !user) return error!;

  const { id } = await context.params;
  const caseId = Number(id);
  if (!Number.isInteger(caseId) || caseId <= 0) {
    return Response.json({ error: "Invalid case ID" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid action" }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(cases)
    .where(eq(cases.id, caseId))
    .limit(1);

  if (!existing) {
    return Response.json({ error: "Case not found" }, { status: 404 });
  }

  let isOpen = existing.isOpen;
  let eventClosesAt: Date | null = null;
  let detailText = "";

  if (parsed.data.action === "open_1h") {
    isOpen = true;
    eventClosesAt = new Date(Date.now() + 60 * 60 * 1000);
    detailText = "Opened for 1-hour Winter Event";
  } else if (parsed.data.action === "open_2h") {
    isOpen = true;
    eventClosesAt = new Date(Date.now() + 2 * 60 * 60 * 1000);
    detailText = "Opened for 2-hour Winter Event";
  } else if (parsed.data.action === "open_always") {
    isOpen = true;
    eventClosesAt = null;
    detailText = "Opened indefinitely";
  } else {
    isOpen = false;
    eventClosesAt = null;
    detailText = "Closed immediately";
  }

  const [updated] = await db
    .update(cases)
    .set({ isOpen, eventClosesAt })
    .where(eq(cases.id, caseId))
    .returning();

  await recordAuditLog({
    actorId: user.id,
    actorUsername: user.username,
    action: `CASE_${parsed.data.action.toUpperCase()}`,
    targetType: "case",
    targetId: updated.id,
    targetLabel: updated.name,
    details: detailText,
  });

  return Response.json({
    case: {
      ...updated,
      isCurrentlyOpen: isCaseCurrentlyOpen(updated),
      eventClosesAt: updated.eventClosesAt
        ? updated.eventClosesAt.toISOString()
        : null,
    },
  });
}

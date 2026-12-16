import { z } from "zod";
import { db } from "@/db";
import { promoCodes } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { requirePermission } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, error } = await requirePermission("can_manage_promos");
  if (error || !user) return error!;

  // Never expose secret owner code in admin promo list
  const rows = await db
    .select()
    .from(promoCodes)
    .where(eq(promoCodes.isSecret, false))
    .orderBy(desc(promoCodes.id));

  return Response.json({
    promos: rows.map((p) => ({
      id: p.id,
      code: p.code,
      rewardType: p.rewardType,
      rewardValue: p.rewardValue,
      maxUses: p.maxUses,
      usesCount: p.usesCount,
      isActive: p.isActive,
      createdAt: p.createdAt.toISOString(),
    })),
  });
}

const createSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(32)
    .regex(/^[a-zA-Z0-9_-]+$/),
  rewardValue: z.number().int().min(10).max(500000),
  maxUses: z.number().int().min(1).max(100000).default(100),
});

export async function POST(req: Request) {
  const { user, error } = await requirePermission("can_manage_promos");
  if (error || !user) return error!;

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid promo code fields" }, { status: 400 });
  }

  const normalized = parsed.data.code.toLowerCase();
  const existing = await db
    .select({ id: promoCodes.id })
    .from(promoCodes)
    .where(eq(promoCodes.code, normalized))
    .limit(1);

  if (existing.length > 0) {
    return Response.json({ error: "Promo code already exists" }, { status: 409 });
  }

  const [created] = await db
    .insert(promoCodes)
    .values({
      code: normalized,
      rewardType: "coins",
      rewardValue: parsed.data.rewardValue,
      maxUses: parsed.data.maxUses,
      isActive: true,
      isSecret: false,
    })
    .returning();

  await recordAuditLog({
    actorId: user.id,
    actorUsername: user.username,
    action: "PROMO_CREATED",
    targetType: "promo",
    targetId: created.id,
    targetLabel: created.code.toUpperCase(),
    details: `+${created.rewardValue} FC · max ${created.maxUses} uses`,
  });

  return Response.json(
    {
      promo: {
        id: created.id,
        code: created.code,
        rewardType: created.rewardType,
        rewardValue: created.rewardValue,
        maxUses: created.maxUses,
        usesCount: created.usesCount,
        isActive: created.isActive,
        createdAt: created.createdAt.toISOString(),
      },
    },
    { status: 201 }
  );
}

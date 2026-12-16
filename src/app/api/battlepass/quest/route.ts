import { z } from "zod";
import { db } from "@/db";
import { questClaims, users } from "@/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { requireUser, sanitizeUser } from "@/lib/auth";
import { WINTER_QUESTS } from "@/lib/quests";

export const dynamic = "force-dynamic";

const schema = z.object({
  questKey: z.string().min(1),
});

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error || !user) return error!;

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid quest" }, { status: 400 });
  }

  const quest = WINTER_QUESTS.find((q) => q.key === parsed.data.questKey);
  if (!quest) {
    return Response.json({ error: "Quest not found" }, { status: 404 });
  }

  if (quest.getProgress(user) < quest.target) {
    return Response.json({ error: "Quest not completed yet" }, { status: 400 });
  }

  try {
    const result = await db.transaction(async (tx) => {
      const existing = await tx
        .select({ id: questClaims.id })
        .from(questClaims)
        .where(and(eq(questClaims.userId, user.id), eq(questClaims.questKey, quest.key)))
        .limit(1);

      if (existing.length > 0) {
        return { kind: "err" as const, status: 409, message: "Quest already claimed" };
      }

      await tx.insert(questClaims).values({
        userId: user.id,
        questKey: quest.key,
      });

      const [updated] = await tx
        .update(users)
        .set({
          xp: sql`${users.xp} + ${quest.xpReward}`,
          balance: sql`${users.balance} + ${quest.coinsReward}`,
        })
        .where(eq(users.id, user.id))
        .returning();

      return {
        kind: "ok" as const,
        xpReward: quest.xpReward,
        coinsReward: quest.coinsReward,
        user: sanitizeUser(updated),
      };
    });

    if (result.kind === "err") {
      return Response.json({ error: result.message }, { status: result.status });
    }
    return Response.json(result);
  } catch (err) {
    console.error("Quest claim error:", err);
    return Response.json({ error: "Could not claim quest" }, { status: 500 });
  }
}

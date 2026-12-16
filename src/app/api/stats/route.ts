import { db } from "@/db";
import { cases, trades, users } from "@/db/schema";
import { count, eq, sum } from "drizzle-orm";
import { ensureSeeded } from "@/db/seed-core";
import { isCaseCurrentlyOpen } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();
    const [{ value: totalUsers }] = await db.select({ value: count() }).from(users);
    const [{ value: totalOpened }] = await db
      .select({ value: sum(users.casesOpenedCount) })
      .from(users);
    const [{ value: totalTrades }] = await db
      .select({ value: count() })
      .from(trades)
      .where(eq(trades.status, "accepted"));

    const winterCases = await db
      .select()
      .from(cases)
      .where(eq(cases.isWinterEvent, true));
    const activeEvents = winterCases.filter(isCaseCurrentlyOpen).length;

    return Response.json({
      stats: {
        totalUsers: Number(totalUsers ?? 0),
        totalCasesOpened: Number(totalOpened ?? 0),
        activeEvents,
        totalTrades: Number(totalTrades ?? 0),
      },
    });
  } catch {
    return Response.json({
      stats: { totalUsers: 0, totalCasesOpened: 0, activeEvents: 0, totalTrades: 0 },
    });
  }
}

import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireUser, sanitizeUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const schema = z.object({
  locale: z.enum(["en", "ru", "uk"]),
});

export async function PATCH(req: Request) {
  const { user, error } = await requireUser();
  if (error || !user) return error!;

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid locale" }, { status: 400 });
  }

  // Strictly restrict Ukrainian language to Owner only (not even regular admins!)
  if (parsed.data.locale === "uk" && user.role !== "owner") {
    return Response.json(
      { error: "Ukrainian language is exclusively available to the game Owner" },
      { status: 403 }
    );
  }

  const [updated] = await db
    .update(users)
    .set({ locale: parsed.data.locale })
    .where(eq(users.id, user.id))
    .returning();

  return Response.json({ user: sanitizeUser(updated) });
}

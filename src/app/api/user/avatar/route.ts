import { z } from "zod";
import { db } from "@/db";
import { skins, userInventory, users } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { requireUser, sanitizeUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const schema = z.object({
  skinSlug: z.string().min(1),
});

export async function PATCH(req: Request) {
  const { user, error } = await requireUser();
  if (error || !user) return error!;

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid skin" }, { status: 400 });
  }

  const slug = parsed.data.skinSlug;
  if (slug !== "frozen-steve") {
    const owned = await db
      .select({ id: userInventory.id })
      .from(userInventory)
      .innerJoin(skins, eq(userInventory.skinId, skins.id))
      .where(and(eq(userInventory.userId, user.id), eq(skins.slug, slug)))
      .limit(1);

    if (owned.length === 0 && user.role !== "owner") {
      return Response.json({ error: "You must own this skin to equip it" }, { status: 403 });
    }
  }

  const [updated] = await db
    .update(users)
    .set({ avatarSkinSlug: slug })
    .where(eq(users.id, user.id))
    .returning();

  return Response.json({ user: sanitizeUser(updated) });
}

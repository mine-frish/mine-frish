import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { createSession, hashPassword, sanitizeUser } from "@/lib/auth";
import { ensureSeeded } from "@/db/seed-core";

export const dynamic = "force-dynamic";

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(24, "Username must be at most 24 characters")
    .regex(/^[a-zA-Z0-9_\-.\u0400-\u04FF]+$/, "Only letters, numbers, _, - and . allowed"),
  password: z
    .string()
    .min(4, "Password must be at least 4 characters")
    .max(100, "Password is too long"),
});

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json().catch(() => null);
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const { username, password } = parsed.data;
    const usernameLower = username.toLowerCase();

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.usernameLower, usernameLower))
      .limit(1);

    if (existing.length > 0) {
      return Response.json({ error: "Username is already taken" }, { status: 409 });
    }

    const passwordHash = hashPassword(password);
    const [created] = await db
      .insert(users)
      .values({
        username,
        usernameLower,
        passwordHash,
        role: "user",
        balance: 5000,
        locale: "ru",
        avatarSkinSlug: "frozen-steve",
      })
      .returning();

    await createSession(created.id);
    return Response.json({ user: sanitizeUser(created) }, { status: 201 });
  } catch (err) {
    console.error("Register error:", err);
    return Response.json({ error: "Registration failed" }, { status: 500 });
  }
}

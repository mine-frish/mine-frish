import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { createSession, sanitizeUser, verifyPassword } from "@/lib/auth";
import { ensureSeeded } from "@/db/seed-core";

export const dynamic = "force-dynamic";

const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json({ error: "Username and password required" }, { status: 400 });
    }

    const { username, password } = parsed.data;
    const [found] = await db
      .select()
      .from(users)
      .where(eq(users.usernameLower, username.toLowerCase()))
      .limit(1);

    if (!found || !verifyPassword(password, found.passwordHash)) {
      return Response.json({ error: "Invalid username or password" }, { status: 401 });
    }

    if (found.isBanned) {
      return Response.json({ error: "This account has been suspended" }, { status: 403 });
    }

    await createSession(found.id);
    return Response.json({ user: sanitizeUser(found) });
  } catch (err) {
    console.error("Login error:", err);
    return Response.json({ error: "Login failed" }, { status: 500 });
  }
}

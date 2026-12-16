import { getCurrentUser } from "@/lib/auth";
import { ensureSeeded } from "@/db/seed-core";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();
    const user = await getCurrentUser();
    return Response.json({ user });
  } catch {
    return Response.json({ user: null });
  }
}

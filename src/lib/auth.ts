import crypto from "crypto";
import { cookies } from "next/headers";
import { db } from "@/db";
import {
  sessions,
  users,
  type AdminPermissions,
  type Locale,
  type UserRole,
  DEFAULT_PERMISSIONS,
  OWNER_PERMISSIONS,
} from "@/db/schema";
import { and, eq, gt } from "drizzle-orm";

export const SESSION_COOKIE_NAME = "mf_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

export interface PublicUser {
  id: number;
  username: string;
  role: UserRole;
  permissions: AdminPermissions;
  balance: number;
  xp: number;
  battlePassPremium: boolean;
  locale: Locale;
  avatarSkinSlug: string;
  isBanned: boolean;
  casesOpenedCount: number;
  upgradesAttemptedCount: number;
  upgradesWonCount: number;
  tradesCompletedCount: number;
  lastDailyClaimAt: string | null;
  createdAt: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function resolveAllowedLocale(locale: string | null | undefined, role?: UserRole | null): Locale {
  if (locale === "uk" && role === "owner") return "uk";
  if (locale === "en") return "en";
  return "ru";
}

export function normalizePermissions(
  role: UserRole,
  perms: Partial<AdminPermissions> | null | undefined
): AdminPermissions {
  if (role === "owner") return { ...OWNER_PERMISSIONS };
  if (role !== "admin") return { ...DEFAULT_PERMISSIONS };
  return {
    can_manage_cases: Boolean(perms?.can_manage_cases),
    can_edit_balance: Boolean(perms?.can_edit_balance),
    can_manage_promos: Boolean(perms?.can_manage_promos),
    can_view_logs: Boolean(perms?.can_view_logs),
    can_manage_users: Boolean(perms?.can_manage_users),
  };
}

export function sanitizeUser(row: typeof users.$inferSelect): PublicUser {
  const role = row.role as UserRole;
  return {
    id: row.id,
    username: row.username,
    role,
    permissions: normalizePermissions(role, row.permissions),
    balance: row.balance,
    xp: row.xp,
    battlePassPremium: row.battlePassPremium,
    locale: resolveAllowedLocale(row.locale, role),
    avatarSkinSlug: row.avatarSkinSlug,
    isBanned: row.isBanned,
    casesOpenedCount: row.casesOpenedCount,
    upgradesAttemptedCount: row.upgradesAttemptedCount,
    upgradesWonCount: row.upgradesWonCount,
    tradesCompletedCount: row.tradesCompletedCount,
    lastDailyClaimAt: row.lastDailyClaimAt ? row.lastDailyClaimAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export function hasPermission(
  user: PublicUser | null,
  perm: keyof AdminPermissions
): boolean {
  if (!user) return false;
  if (user.role === "owner") return true;
  if (user.role !== "admin") return false;
  return Boolean(user.permissions[perm]);
}

export function canAccessAdmin(user: PublicUser | null): boolean {
  if (!user) return false;
  if (user.role === "owner") return true;
  if (user.role !== "admin") return false;
  return Object.values(user.permissions).some(Boolean) || true;
}

export async function createSession(userId: number): Promise<void> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await db.insert(sessions).values({
    tokenHash,
    userId,
    expiresAt,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: false, // works reliably over local HTTP preview as well as HTTPS proxies
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    const tokenHash = hashToken(rawToken);
    await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  }
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentUser(): Promise<PublicUser | null> {
  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!rawToken) return null;
    const tokenHash = hashToken(rawToken);
    const now = new Date();

    const rows = await db
      .select({ user: users })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
      .limit(1);

    const match = rows[0]?.user;
    if (!match || match.isBanned) return null;
    return sanitizeUser(match);
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<
  { user: PublicUser; error: null } | { user: null; error: Response }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      error: Response.json({ error: "Authentication required" }, { status: 401 }),
    };
  }
  return { user, error: null };
}

export async function requirePermission(
  perm: keyof AdminPermissions | "owner_only" | "any_staff"
): Promise<{ user: PublicUser; error: null } | { user: null; error: Response }> {
  const { user, error } = await requireUser();
  if (error || !user) return { user: null, error: error! };

  if (perm === "owner_only") {
    if (user.role !== "owner") {
      return {
        user: null,
        error: Response.json({ error: "Owner access required" }, { status: 403 }),
      };
    }
    return { user, error: null };
  }

  if (perm === "any_staff") {
    if (user.role !== "owner" && user.role !== "admin") {
      return {
        user: null,
        error: Response.json({ error: "Staff access required" }, { status: 403 }),
      };
    }
    return { user, error: null };
  }

  if (!hasPermission(user, perm)) {
    return {
      user: null,
      error: Response.json({ error: `Missing permission: ${perm}` }, { status: 403 }),
    };
  }
  return { user, error: null };
}

export function secureRandomFloat(): number {
  const buf = crypto.randomBytes(4);
  return buf.readUInt32BE(0) / 0x100000000;
}

export function secureRandomInt(maxExclusive: number): number {
  return crypto.randomInt(0, maxExclusive);
}

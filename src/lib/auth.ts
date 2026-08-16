import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./prisma";
import { hashPassword, verifyPassword } from "./password";
import { withStatus, type ShopWithStatus } from "./shops";
import { can, landingFor, type Permission, type Role, type ShopRole } from "./permissions";

export const SESSION_COOKIE = "pos_session";
const SESSION_DAYS = 7;

export type AuthUser = {
  id: number;
  username: string;
  name: string;
  role: Role;
  /** null for superadmins, who belong to no shop. */
  shop: ShopWithStatus | null;
};

export type ManagedUser = {
  id: number;
  username: string;
  name: string;
  role: Role;
  shop_id: number | null;
  active: number;
  created_at: string;
  updated_at: string;
};

/**
 * A user known to belong to a shop, so its role can never be "superadmin".
 * True by construction: superadmins have shopId null.
 */
export type ShopUser = Omit<ManagedUser, "role"> & { role: ShopRole };

export class AuthError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

type UserRow = {
  id: number;
  username: string;
  name: string;
  role: string;
  shopId: number | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const shapeUser = (u: UserRow): ManagedUser => ({
  id: u.id,
  username: u.username,
  name: u.name,
  role: u.role as Role,
  shop_id: u.shopId,
  active: u.active ? 1 : 0,
  created_at: u.createdAt.toISOString(),
  updated_at: u.updatedAt.toISOString(),
});

/* -------------------------------- sessions ------------------------------- */

async function purgeExpired() {
  await prisma.session.deleteMany({ where: { expiresAt: { lte: new Date() } } });
}

export async function createSession(userId: number): Promise<{ token: string; maxAge: number }> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await prisma.session.create({ data: { token, userId, expiresAt } });
  return { token, maxAge: SESSION_DAYS * 24 * 60 * 60 };
}

export async function destroySession(token: string) {
  await prisma.session.deleteMany({ where: { token } });
}

/** Log every device out — used when a password changes. */
export async function destroyUserSessions(userId: number) {
  await prisma.session.deleteMany({ where: { userId } });
}

/** Log out every member of a shop — used when a shop is switched off. */
export async function destroyShopSessions(shopId: number) {
  await prisma.session.deleteMany({ where: { user: { shopId } } });
}

/**
 * Session token from either the browser cookie or an `Authorization: Bearer`
 * header. The tablet terminal runs on its own origin, where a SameSite=Lax
 * cookie would never be sent, so it carries the same token in a header instead.
 */
async function currentToken(): Promise<string | null> {
  const auth = (await headers()).get("authorization");
  if (auth?.startsWith("Bearer ")) {
    const token = auth.slice(7).trim();
    if (token) return token;
  }
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const token = await currentToken();
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { token },
    include: { user: { include: { shop: true } } },
  });

  if (!session || session.expiresAt <= new Date()) return null;
  // A deactivated account loses access immediately, session or not.
  if (!session.user.active) return null;

  return {
    id: session.user.id,
    username: session.user.username,
    name: session.user.name,
    role: session.user.role as Role,
    shop: session.user.shop ? withStatus(session.user.shop) : null,
  };
}

/* --------------------------------- guards -------------------------------- */

/**
 * For server components. Redirects rather than throwing.
 * A blocked shop (expired or switched off) is sent to the notice page.
 */
export async function requireAuth(permission?: Permission): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.shop?.blocked) redirect("/suspended");
  if (permission && !can(user.role, permission)) redirect(landingFor(user.role));
  return user;
}

/** Like requireAuth but guarantees a shop, for pages that trade inside one. */
export async function requireShop(
  permission?: Permission,
): Promise<AuthUser & { shop: ShopWithStatus }> {
  const user = await requireAuth(permission);
  if (!user.shop) redirect(landingFor(user.role));
  return user as AuthUser & { shop: ShopWithStatus };
}

/** For route handlers. Throws an AuthError that `fail()` turns into 401/403. */
export async function requireApiUser(permission?: Permission): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError(401, "ກະລຸນາເຂົ້າສູ່ລະບົບກ່ອນ");
  if (user.shop?.blocked) {
    throw new AuthError(
      403,
      user.shop.status === "expired"
        ? "ຮ້ານນີ້ໝົດອາຍຸການໃຊ້ງານແລ້ວ ກະລຸນາຕິດຕໍ່ຜູ້ໃຫ້ບໍລິການ"
        : "ຮ້ານນີ້ຖືກປິດການໃຊ້ງານຢູ່",
    );
  }
  if (permission && !can(user.role, permission))
    throw new AuthError(403, "ທ່ານບໍ່ມີສິດໃຊ້ງານສ່ວນນີ້");
  return user;
}

/** Route-handler guard for endpoints that operate on a shop's own data. */
export async function requireApiShop(
  permission?: Permission,
): Promise<AuthUser & { shop: ShopWithStatus }> {
  const user = await requireApiUser(permission);
  if (!user.shop) throw new AuthError(403, "ບັນຊີນີ້ບໍ່ໄດ້ສັງກັດຮ້ານໃດ");
  return user as AuthUser & { shop: ShopWithStatus };
}

/* ------------------------------ authentication --------------------------- */

/**
 * Slows down guessing without locking a real cashier out of the till mid-shift:
 * attempts are counted per username in memory and expire after the window.
 */
const ATTEMPT_WINDOW_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const attempts = new Map<string, { count: number; first: number }>();

function tooManyAttempts(username: string, now: number): boolean {
  const entry = attempts.get(username);
  if (!entry) return false;
  if (now - entry.first > ATTEMPT_WINDOW_MS) {
    attempts.delete(username);
    return false;
  }
  return entry.count >= MAX_ATTEMPTS;
}

function recordFailure(username: string, now: number) {
  const entry = attempts.get(username);
  if (!entry || now - entry.first > ATTEMPT_WINDOW_MS) {
    attempts.set(username, { count: 1, first: now });
  } else {
    entry.count++;
  }
}

export async function login(
  username: string,
  password: string,
  now = Date.now(),
): Promise<AuthUser> {
  const key = username.trim().toLowerCase();
  if (tooManyAttempts(key, now))
    throw new AuthError(429, "ພະຍາຍາມຫຼາຍເກີນໄປ ກະລຸນາລໍຖ້າ 5 ນາທີ");

  const row = await prisma.user.findFirst({
    where: { username: { equals: key, mode: "insensitive" } },
    include: { shop: true },
  });

  // Same message either way so the form can't be used to discover usernames.
  const invalid = new AuthError(401, "ຊື່ຜູ້ໃຊ້ ຫຼື ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ");
  if (!row || !verifyPassword(password, row.passwordHash)) {
    recordFailure(key, now);
    throw invalid;
  }
  if (!row.active) throw new AuthError(403, "ບັນຊີນີ້ຖືກປິດການໃຊ້ງານ");
  if (row.shopId !== null && !row.shop) throw new AuthError(403, "ບໍ່ພົບຮ້ານຂອງບັນຊີນີ້");

  attempts.delete(key);
  await purgeExpired();

  // A blocked shop can still sign in — the notice page explains why and shows
  // the expiry date, which is more useful than a bare login failure.
  return {
    id: row.id,
    username: row.username,
    name: row.name,
    role: row.role as Role,
    shop: row.shop ? withStatus(row.shop) : null,
  };
}

/* ------------------------------ user management -------------------------- */

/** Users of one shop. Superadmins are never listed inside a shop. */
export async function listUsers(shopId: number): Promise<ShopUser[]> {
  const rows = await prisma.user.findMany({
    where: { shopId },
    orderBy: [{ role: "asc" }, { username: "asc" }],
  });
  return rows.map(shapeUser) as ShopUser[];
}

export async function getUser(id: number): Promise<ManagedUser | undefined> {
  const row = await prisma.user.findUnique({ where: { id } });
  return row ? shapeUser(row) : undefined;
}

export async function createUser(input: {
  username: string;
  password: string;
  name: string;
  role: ShopRole;
  shopId: number;
  active?: boolean;
}): Promise<ManagedUser> {
  const row = await prisma.user.create({
    data: {
      username: input.username.trim(),
      passwordHash: hashPassword(input.password),
      name: input.name.trim(),
      role: input.role,
      shopId: input.shopId,
      active: input.active !== false,
    },
  });
  return shapeUser(row);
}

export async function updateUser(
  id: number,
  input: { username?: string; name?: string; role?: ShopRole; active?: boolean; password?: string },
): Promise<ManagedUser | undefined> {
  const current = await prisma.user.findUnique({ where: { id } });
  if (!current) return undefined;

  // Never let a shop's last admin be demoted or switched off — that would lock
  // everyone in that shop out of user management with no way back in.
  const losingAdmin =
    current.role === "admin" &&
    ((input.role !== undefined && input.role !== "admin") || input.active === false);
  if (losingAdmin && current.shopId !== null && (await countActiveAdmins(current.shopId)) <= 1) {
    throw new AuthError(400, "ຮ້ານນີ້ຕ້ອງມີຜູ້ດູແລລະບົບຢ່າງໜ້ອຍ 1 ຄົນ");
  }

  const row = await prisma.user.update({
    where: { id },
    data: {
      username: (input.username ?? current.username).trim(),
      name: (input.name ?? current.name).trim(),
      role: input.role ?? current.role,
      active: input.active === undefined ? current.active : input.active,
      ...(input.password ? { passwordHash: hashPassword(input.password) } : {}),
    },
  });
  return shapeUser(row);
}

export async function setPassword(id: number, password: string) {
  await prisma.user.update({ where: { id }, data: { passwordHash: hashPassword(password) } });
}

export async function verifyUserPassword(id: number, password: string): Promise<boolean> {
  const row = await prisma.user.findUnique({ where: { id }, select: { passwordHash: true } });
  return !!row && verifyPassword(password, row.passwordHash);
}

export async function deleteUser(id: number): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) return false;
  if (user.role === "admin" && user.shopId !== null && (await countActiveAdmins(user.shopId)) <= 1)
    throw new AuthError(400, "ຮ້ານນີ້ຕ້ອງມີຜູ້ດູແລລະບົບຢ່າງໜ້ອຍ 1 ຄົນ");

  await prisma.user.delete({ where: { id } });
  return true;
}

function countActiveAdmins(shopId: number): Promise<number> {
  return prisma.user.count({ where: { shopId, role: "admin", active: true } });
}

/* --------------------------------- bootstrap ----------------------------- */

export const DEFAULT_SUPERADMIN = {
  username: "superadmin",
  password: "super123",
  name: "ຜູ້ດູແລລະບົບໃຫຍ່",
};

/** Make sure there is always someone who can create the first shop. */
export async function ensureSuperadmin() {
  const existing = await prisma.user.count({ where: { role: "superadmin" } });
  if (existing > 0) return;

  await prisma.user.create({
    data: {
      username: DEFAULT_SUPERADMIN.username,
      passwordHash: hashPassword(DEFAULT_SUPERADMIN.password),
      name: DEFAULT_SUPERADMIN.name,
      role: "superadmin",
    },
  });
}

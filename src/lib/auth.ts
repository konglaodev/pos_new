import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getSystemDb } from "./systemDb";
import { hashPassword, verifyPassword } from "./password";
import { withStatus, type Shop, type ShopWithStatus } from "./shops";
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

export class AuthError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/* -------------------------------- sessions ------------------------------- */

function purgeExpired() {
  getSystemDb()
    .prepare("DELETE FROM sessions WHERE expires_at <= datetime('now','localtime')")
    .run();
}

export function createSession(userId: number): { token: string; maxAge: number } {
  const token = randomBytes(32).toString("hex");
  getSystemDb()
    .prepare(
      `INSERT INTO sessions (token, user_id, expires_at)
       VALUES (?, ?, datetime('now','localtime', ?))`,
    )
    .run(token, userId, `+${SESSION_DAYS} days`);
  return { token, maxAge: SESSION_DAYS * 24 * 60 * 60 };
}

export function destroySession(token: string) {
  getSystemDb().prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

/** Log every device out — used when a password changes. */
export function destroyUserSessions(userId: number) {
  getSystemDb().prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
}

/** Log out every member of a shop — used when a shop is switched off. */
export function destroyShopSessions(shopId: number) {
  getSystemDb()
    .prepare("DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE shop_id = ?)")
    .run(shopId);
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

  const row = getSystemDb()
    .prepare(
      `SELECT u.id, u.username, u.name, u.role, u.active, u.shop_id
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.expires_at > datetime('now','localtime')`,
    )
    .get(token) as
    | { id: number; username: string; name: string; role: Role; active: number; shop_id: number | null }
    | undefined;

  // A deactivated account loses access immediately, session or not.
  if (!row || row.active !== 1) return null;

  let shop: ShopWithStatus | null = null;
  if (row.shop_id !== null) {
    const shopRow = getSystemDb().prepare("SELECT * FROM shops WHERE id = ?").get(row.shop_id) as
      | Shop
      | undefined;
    // A shop-scoped user whose shop vanished has nowhere to work.
    if (!shopRow) return null;
    shop = withStatus(shopRow);
  }

  return { id: row.id, username: row.username, name: row.name, role: row.role, shop };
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

export function login(username: string, password: string, now = Date.now()): AuthUser {
  const key = username.trim().toLowerCase();
  if (tooManyAttempts(key, now))
    throw new AuthError(429, "ພະຍາຍາມຫຼາຍເກີນໄປ ກະລຸນາລໍຖ້າ 5 ນາທີ");

  const row = getSystemDb()
    .prepare("SELECT * FROM users WHERE username = ? COLLATE NOCASE")
    .get(key) as
    | {
        id: number;
        username: string;
        name: string;
        role: Role;
        password_hash: string;
        active: number;
        shop_id: number | null;
      }
    | undefined;

  // Same message either way so the form can't be used to discover usernames.
  const invalid = new AuthError(401, "ຊື່ຜູ້ໃຊ້ ຫຼື ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ");
  if (!row || !verifyPassword(password, row.password_hash)) {
    recordFailure(key, now);
    throw invalid;
  }
  if (row.active !== 1) throw new AuthError(403, "ບັນຊີນີ້ຖືກປິດການໃຊ້ງານ");

  let shop: ShopWithStatus | null = null;
  if (row.shop_id !== null) {
    const shopRow = getSystemDb().prepare("SELECT * FROM shops WHERE id = ?").get(row.shop_id) as
      | Shop
      | undefined;
    if (!shopRow) throw new AuthError(403, "ບໍ່ພົບຮ້ານຂອງບັນຊີນີ້");
    shop = withStatus(shopRow);
  }

  attempts.delete(key);
  purgeExpired();
  // A blocked shop can still sign in — the notice page explains why and shows
  // the expiry date, which is more useful than a bare login failure.
  return { id: row.id, username: row.username, name: row.name, role: row.role, shop };
}

/* ------------------------------ user management -------------------------- */

const USER_COLUMNS =
  "id, username, name, role, shop_id, active, created_at, updated_at";

/**
 * A user known to belong to a shop, so its role can never be "superadmin".
 * True by construction: superadmins have shop_id NULL.
 */
export type ShopUser = Omit<ManagedUser, "role"> & { role: ShopRole };

/** Users of one shop. Superadmins are never listed inside a shop. */
export function listUsers(shopId: number): ShopUser[] {
  return getSystemDb()
    .prepare(`SELECT ${USER_COLUMNS} FROM users WHERE shop_id = ? ORDER BY role, username`)
    .all(shopId) as ShopUser[];
}

export function getUser(id: number): ManagedUser | undefined {
  return getSystemDb()
    .prepare(`SELECT ${USER_COLUMNS} FROM users WHERE id = ?`)
    .get(id) as ManagedUser | undefined;
}

export function createUser(input: {
  username: string;
  password: string;
  name: string;
  role: ShopRole;
  shopId: number;
  active?: boolean;
}): ManagedUser {
  const res = getSystemDb()
    .prepare(
      "INSERT INTO users (username, password_hash, name, role, shop_id, active) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(
      input.username.trim(),
      hashPassword(input.password),
      input.name.trim(),
      input.role,
      input.shopId,
      input.active === false ? 0 : 1,
    );
  return getUser(res.lastInsertRowid as number)!;
}

export function updateUser(
  id: number,
  input: { username?: string; name?: string; role?: ShopRole; active?: boolean; password?: string },
): ManagedUser | undefined {
  const db = getSystemDb();
  const current = getUser(id);
  if (!current) return undefined;

  // Never let a shop's last admin be demoted or switched off — that would lock
  // everyone in that shop out of user management with no way back in.
  const losingAdmin =
    current.role === "admin" &&
    ((input.role !== undefined && input.role !== "admin") || input.active === false);
  if (losingAdmin && current.shop_id !== null && countActiveAdmins(current.shop_id) <= 1) {
    throw new AuthError(400, "ຮ້ານນີ້ຕ້ອງມີຜູ້ດູແລລະບົບຢ່າງໜ້ອຍ 1 ຄົນ");
  }

  db.prepare(
    `UPDATE users SET username = @username, name = @name, role = @role, active = @active,
       updated_at = datetime('now','localtime')
     WHERE id = @id`,
  ).run({
    id,
    username: (input.username ?? current.username).trim(),
    name: (input.name ?? current.name).trim(),
    role: input.role ?? current.role,
    active: input.active === undefined ? current.active : input.active ? 1 : 0,
  });

  if (input.password) setPassword(id, input.password);
  return getUser(id);
}

export function setPassword(id: number, password: string) {
  getSystemDb()
    .prepare(
      "UPDATE users SET password_hash = ?, updated_at = datetime('now','localtime') WHERE id = ?",
    )
    .run(hashPassword(password), id);
}

export function verifyUserPassword(id: number, password: string): boolean {
  const row = getSystemDb().prepare("SELECT password_hash FROM users WHERE id = ?").get(id) as
    | { password_hash: string }
    | undefined;
  return !!row && verifyPassword(password, row.password_hash);
}

export function deleteUser(id: number): boolean {
  const user = getUser(id);
  if (!user) return false;
  if (user.role === "admin" && user.shop_id !== null && countActiveAdmins(user.shop_id) <= 1)
    throw new AuthError(400, "ຮ້ານນີ້ຕ້ອງມີຜູ້ດູແລລະບົບຢ່າງໜ້ອຍ 1 ຄົນ");

  return getSystemDb().prepare("DELETE FROM users WHERE id = ?").run(id).changes > 0;
}

function countActiveAdmins(shopId: number): number {
  const { n } = getSystemDb()
    .prepare(
      "SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND active = 1 AND shop_id = ?",
    )
    .get(shopId) as { n: number };
  return n;
}

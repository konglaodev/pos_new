import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/**
 * scrypt from Node's stdlib — no dependency, and deliberately slow enough that
 * a stolen database doesn't hand over the passwords.
 * Stored as: scrypt$<salt hex>$<key hex>
 */
const KEY_LEN = 64;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const key = scryptSync(password, salt, KEY_LEN);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, saltHex, keyHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !keyHex) return false;

  const expected = Buffer.from(keyHex, "hex");
  if (expected.length !== KEY_LEN) return false;

  const actual = scryptSync(password, Buffer.from(saltHex, "hex"), KEY_LEN);
  return timingSafeEqual(expected, actual);
}

/** Shared rule so the API and the UI agree on what counts as acceptable. */
export function passwordProblem(password: string): string | null {
  if (password.length < 6) return "ລະຫັດຜ່ານຕ້ອງມີຢ່າງໜ້ອຍ 6 ຕົວອັກສອນ";
  return null;
}

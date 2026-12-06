import "server-only";
import { compare, hash } from "bcryptjs";

const COST = 10;

export function hashPassword(plain: string): Promise<string> {
  return hash(plain, COST);
}

export function verifyPassword(plain: string, passwordHash: string): Promise<boolean> {
  return compare(plain, passwordHash);
}

/**
 * A real hash of a random string, compared against when the email is unknown, so sign-in takes
 * as long as it does for a real account and the timing doesn't reveal which emails exist.
 */
export const DUMMY_PASSWORD_HASH = "$2b$10$JlopgFqHC5gfHi4ae4bn4.poIvjL.pwR1cGn3sXsPw4yGkttjsmBa";

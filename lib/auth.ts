import { SignJWT, jwtVerify } from "jose";
import { cache } from "react";
import { cookies } from "next/headers";
import { isDemoMode } from "./env";
import type { Role, SessionUser } from "./types";

export const SESSION_COOKIE = "cm_session";
const SESSION_DAYS = 7;

function secret(): Uint8Array {
  const s = process.env.AUTH_SECRET;
  const productionDb =
    process.env.NODE_ENV === "production" &&
    Boolean(process.env.DATABASE_URL) &&
    !isDemoMode();
  if (productionDb && (!s || s.length < 32)) {
    // Fail closed: never sign/verify real sessions with a weak/missing secret.
    throw new Error(
      "AUTH_SECRET must be set to at least 32 characters in production " +
      "database mode. Set AUTH_SECRET in the hosting environment.",
    );
  }
  if (!s) {
    // Demo mode only (no DATABASE_URL, or DEMO_MODE=true).
    return new TextEncoder().encode("campusmark-demo-only-secret-change-me");
  }
  return new TextEncoder().encode(s);
}

export async function createSessionToken(user: SessionUser): Promise<string> {
  const key = secret();
  return new SignJWT({
    email: user.email,
    name: user.name,
    nameEn: user.nameEn ?? "",
    role: user.role,
    tv: user.tokenVersion ?? 0,
    mustChangePassword: Boolean(user.mustChangePassword),
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(key);
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  const key = secret(); // throws (fail closed) on misconfigured production secret
  try {
    const { payload } = await jwtVerify(token, key);
    if (!payload.sub || !payload.role) return null;
    return {
      id: payload.sub,
      email: String(payload.email ?? ""),
      name: String(payload.name ?? ""),
      nameEn: String(payload.nameEn ?? ""),
      role: payload.role as Role,
      tokenVersion: typeof payload.tv === "number" ? payload.tv : 0,
      mustChangePassword: payload.mustChangePassword === true,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(user: SessionUser) {
  const token = await createSessionToken(user);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export const getSession = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
});

/**
 * Crypto-random temporary password (>= 12 chars, mixed classes).
 * Issued once to the admin; the account is flagged mustChangePassword.
 */
export function generateTempPassword(length = 14): string {
  const sets = [
    "ABCDEFGHJKMNPQRSTUVWXYZ",
    "abcdefghjkmnpqrstuvwxyz",
    "23456789",
  ];
  const all = sets.join("");
  const rand = (max: number) => {
    const buf = new Uint32Array(1);
    const limit = Math.floor(0xffffffff / max) * max;
    do {
      globalThis.crypto.getRandomValues(buf);
    } while (buf[0] >= limit);
    return buf[0] % max;
  };
  const chars: string[] = sets.map((set) => set[rand(set.length)]);
  while (chars.length < Math.max(12, length)) chars.push(all[rand(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

export const roleHome = (role: Role) =>
  role === "ADMIN" ? "/portal/admin"
  : role === "TEACHER" ? "/portal/teacher"
  : role === "GUARDIAN" ? "/portal/guardian"
  : "/portal/student";

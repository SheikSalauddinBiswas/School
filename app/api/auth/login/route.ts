import { num } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { localeFromRequest } from "@/lib/i18n-server";
import bcrypt from "bcryptjs";
import { after } from "next/server";
import { roleHome, setSessionCookie } from "@/lib/auth";
import {
  audit, clearLoginFailures, fail, loginLockRemainingMs, ok, rateLimit,
  recordLoginFailure,
} from "@/lib/api";
import { getStore } from "@/lib/store";
import { loginSchema, validationMessage } from "@/lib/validation";

// Precomputed bcrypt hash for timing equalisation when the user is missing.
const DUMMY_HASH = "$2b$10$0lJGfEX/ja9ycwe21BfCI.TUSMX7fSTyTXJVUSkz0Uaq/XyE5gW6.";

export async function POST(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`login:${ip}`, 30, 10 * 60 * 1000)) {
    return fail(429, "rate_limited", t("অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।"));
  }
  const parsed = loginSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("ইমেইল ও পাসওয়ার্ড ঠিকভাবে দিন।"));
  const email = parsed.data.email.toLowerCase();
  const { password } = parsed.data;

  const lockedMs = loginLockRemainingMs(email);
  if (lockedMs > 0) {
    after(() => audit(null, "LOGIN_LOCKED", "User", null, email));
    return fail(429, "locked", t("৫ বার ভুল পাসওয়ার্ড হয়েছে। {minutes} মিনিট পরে আবার চেষ্টা করুন।",
        { minutes: num(Math.ceil(lockedMs / 60000), locale) }));
  }
  // Don't block login on the cold-instance seed check (a Neon round
  // trip): query immediately, seed check runs in the background. On a
  // miss, wait for seeding and retry once so first-run demo login on
  // an empty database still works; the dummy bcrypt compare runs in
  // parallel with that wait so failure timing stays equalised.
  const store = await getStore({ waitForSeed: false });
  let user = await store.findUserByEmail(email);
  if (!user) {
    const [, seededUser] = await Promise.all([
      bcrypt.compare(password, DUMMY_HASH),
      (async () => {
        await store.ensureSeeded();
        return store.findUserByEmail(email);
      })(),
    ]);
    user = seededUser;
  }
  // Always run a bcrypt compare (dummy hash when missing) so response
  // timing does not reveal whether the account exists.
  const passwordOk = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  const valid = Boolean(user?.isActive && passwordOk);
  if (!user || !valid) {
    const actor = user
      ? { id: user.id, email: user.email, name: user.name, nameEn: user.nameEn, role: user.role }
      : null;
    after(() => audit(actor, "LOGIN_FAILURE", "User", user?.id ?? null, email));
    const remaining = recordLoginFailure(email);
    if (remaining > 0) {
      after(() => audit(actor, "LOGIN_LOCKOUT", "User", user?.id ?? null,
        t("{email}: ৫ বার ব্যর্থ, ১৫ মিনিট লক", { email })));
      return fail(429, "locked", t("৫ বার ভুল পাসওয়ার্ড হয়েছে। ১৫ মিনিটের জন্য লগইন বন্ধ আছে।"));
    }
    return fail(401, "invalid_credentials", t("ইমেইল বা পাসওয়ার্ড সঠিক নয়।"));
  }
  clearLoginFailures(email);
  const session = {
    id: user.id, email: user.email, name: user.name, nameEn: user.nameEn, role: user.role,
    tokenVersion: user.tokenVersion,
    mustChangePassword: user.mustChangePassword,
  };
  await setSessionCookie(session);
  // Audit write runs after the response is sent (after()) so a slow
  // Neon round trip never delays landing in the portal.
  after(() => audit(session, "LOGIN_SUCCESS", "User", user.id, email));
  return ok({
    user: session,
    mustChangePassword: user.mustChangePassword,
    destination: roleHome(user.role),
  });
}

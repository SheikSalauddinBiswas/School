import { translator } from "@/lib/i18n";
import { localeFromRequest } from "@/lib/i18n-server";
import bcrypt from "bcryptjs";
import { generateTempPassword } from "@/lib/auth";
import { audit, fail, handleStoreError, ok, requireUser } from "@/lib/api";
import { getStore } from "@/lib/store";
import { resetPasswordSchema, validationMessage } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/users/reset-password {userId}
 * Admin only. Returns a one-time temporary password, flags
 * mustChangePassword and bumps tokenVersion (revokes live sessions).
 */
export async function POST(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const parsed = resetPasswordSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("ব্যবহারকারী বেছে নিন।"));
  const store = await getStore();
  try {
    const user = await store.findUserById(parsed.data.userId);
    if (!user) return fail(404, "not_found", t("ব্যবহারকারী পাওয়া যায়নি।"));
    const temporaryPassword = generateTempPassword();
    await store.updateUserPassword(
      user.id, await bcrypt.hash(temporaryPassword, 10),
      { mustChangePassword: true });
    await audit(auth.user, "RESET_PASSWORD", "User", user.id, user.email);
    return ok({
      userId: user.id, email: user.email, temporaryPassword,
      mustChangePassword: true,
    });
  } catch (e) {
    return handleStoreError(e, req);
  }
}

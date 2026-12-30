import { translator } from "@/lib/i18n";
import { localeFromRequest } from "@/lib/i18n-server";
import bcrypt from "bcryptjs";
import { setSessionCookie } from "@/lib/auth";
import { audit, fail, handleStoreError, ok, rateLimit, requireUser } from "@/lib/api";
import { getStore, uid } from "@/lib/store";
import {
  isPastDateValue, profileRequestSchema, profileSchema, validationMessage } from "@/lib/validation";

export async function PATCH(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const auth = await requireUser(undefined, req);
  if ("response" in auth) return auth.response;
  const parsed = profileSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("তথ্য ঠিকভাবে দিন।"));
  const store = await getStore();
  const { name, phone, address, currentPassword, newPassword } = parsed.data;
  try {
    const user = await store.findUserById(auth.user.id);
    if (!user) return fail(401, "unauthenticated", t("লগইন করুন।"));

    // Verify the current password BEFORE applying any change.
    if (newPassword) {
      if (!rateLimit(`pwchange:${auth.user.id}`, 5, 15 * 60 * 1000)) {
        return fail(429, "rate_limited",
          t("অনেকবার চেষ্টা হয়েছে। ১৫ মিনিট পরে আবার চেষ্টা করুন।"));
      }
      if (!currentPassword ||
          !(await bcrypt.compare(currentPassword, user.passwordHash))) {
        await audit(auth.user, "PASSWORD_CHANGE_FAILURE", "User", auth.user.id, "");
        return fail(401, "invalid_credentials", t("বর্তমান পাসওয়ার্ড সঠিক নয়।"));
      }
    }

    if (name !== undefined || phone !== undefined) {
      await store.updateUserProfile(auth.user.id, {
        ...(name !== undefined ? { name } : {}),
        // Empty string clears the phone.
        ...(phone !== undefined ? { phone: phone === "" ? null : phone } : {}),
      });
    }
    if (address !== undefined && auth.user.role === "STUDENT") {
      const student = await store.getStudentByUserId(auth.user.id);
      if (student) {
        await store.updateStudent(student.id, { address: address === "" ? null : address });
      }
    }
    let mustChangePassword = user.mustChangePassword;
    if (newPassword) {
      const updated = await store.updateUserPassword(
        auth.user.id, await bcrypt.hash(newPassword, 10),
        { mustChangePassword: false });
      mustChangePassword = false;
      // Reissue the cookie with the new tokenVersion so this session
      // survives while every other session is revoked.
      await setSessionCookie({
        id: auth.user.id,
        email: auth.user.email,
        name: name ?? auth.user.name,
        role: auth.user.role,
        tokenVersion: updated?.tokenVersion ?? (auth.user.tokenVersion ?? 0) + 1,
        mustChangePassword: false,
      });
      await audit(auth.user, "PASSWORD_CHANGE", "User", auth.user.id, "");
    }
    await audit(auth.user, "UPDATE", "Profile", auth.user.id, "");
    return ok({ saved: true, mustChangePassword });
  } catch (e) {
    return handleStoreError(e, req);
  }
}

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export async function POST(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const auth = await requireUser(["STUDENT"], req);
  if ("response" in auth) return auth.response;
  const parsed = profileRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("অনুরোধ ঠিকভাবে দিন।"));
  const store = await getStore();
  const student = await store.getStudentByUserId(auth.user.id);
  if (!student) return fail(403, "forbidden", t("শিক্ষার্থী প্রোফাইল পাওয়া যায়নি।"));

  // Validate the requested value up front (approval re-checks conflicts).
  const { field, requestedValue } = parsed.data;
  const value = requestedValue.trim();
  if (field === "rollNo" && (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 500)) {
    return fail(400, "invalid_input", t("রোল নম্বর সঠিকভাবে দিন।"));
  }
  if (field === "classId" &&
      !(await store.listClasses()).some((c) => c.id === value)) {
    return fail(400, "invalid_class", t("শ্রেণি পাওয়া যায়নি।"));
  }
  if (field === "dateOfBirth" && !isPastDateValue(value)) {
    return fail(400, "invalid_input", t("সঠিক জন্মতারিখ দিন।"));
  }
  if (field === "bloodGroup" && !BLOOD_GROUPS.includes(value.toUpperCase())) {
    return fail(400, "invalid_input", t("রক্তের গ্রুপ সঠিকভাবে দিন।"));
  }

  try {
    const request = await store.createProfileRequest({
      id: uid("preq"), studentId: student.id, ...parsed.data,
      status: "PENDING", createdAt: new Date().toISOString(),
    });
    await audit(auth.user, "CREATE", "ProfileChangeRequest", request.id,
      `${parsed.data.field} -> ${parsed.data.requestedValue}`);
    return ok({ request }, 201);
  } catch (e) {
    return handleStoreError(e, req);
  }
}

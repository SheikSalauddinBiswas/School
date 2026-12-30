import { translator } from "@/lib/i18n";
import { localeFromRequest } from "@/lib/i18n-server";
import { fail, ok, rateLimit } from "@/lib/api";
import { getStore } from "@/lib/store";
import { locField } from "@/lib/content-i18n";
import { admissionTrackSchema, normalizePhone, validationMessage } from "@/lib/validation";

export async function POST(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`track:${ip}`, 30, 10 * 60 * 1000)) {
    return fail(429, "rate_limited", t("কিছুক্ষণ পরে আবার চেষ্টা করুন।"));
  }
  const parsed = admissionTrackSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("ট্র্যাকিং আইডি ও অভিভাবকের ফোন নম্বর দিন।"));
  const store = await getStore();
  const admission = await store.getAdmissionByTracking(parsed.data.trackingId.trim());
  // Guardian phone (normalised) must match — tracking ID alone never
  // reveals an application.
  if (!admission ||
      normalizePhone(admission.guardianPhone) !== parsed.data.guardianPhone) {
    return fail(404, "not_found", t("এই তথ্যে কোনো আবেদন পাওয়া যায়নি।"));
  }
  return ok({
    admission: {
      trackingId: admission.trackingId,
      applicantName: locField(locale, admission, "applicantName"),
      classApplied: locField(locale, admission, "classApplied"),
      status: admission.status,
      paymentStatus: admission.paymentStatus,
      createdAt: admission.createdAt,
    },
  });
}

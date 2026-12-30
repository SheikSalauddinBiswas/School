import { translator } from "@/lib/i18n";
import { localeFromRequest } from "@/lib/i18n-server";
import { NextResponse } from "next/server";
import {
  audit, fail, handleStoreError, ok, rateLimit, requireUser, resolveClassApplied,
} from "@/lib/api";
import { getGateway } from "@/lib/payments";
import { getStore, isDemoMode, uid } from "@/lib/store";
import { admissionSchema, dhakaTodayISO, validationMessage } from "@/lib/validation";
import { seededEn } from "@/lib/content-i18n";

export const dynamic = "force-dynamic";

/** ADM-YYYY-XXXXXXXX with 8 crypto-random characters. */
function trackingSuffix(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const buf = new Uint32Array(8);
  globalThis.crypto.getRandomValues(buf);
  return [...buf].map((n) => chars[n % chars.length]).join("");
}

export async function GET(req: Request) {
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const store = await getStore();
  return ok({ admissions: await store.listAdmissions() });
}

export async function POST(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`admission:${ip}`, 10, 10 * 60 * 1000)) {
    return fail(429, "rate_limited", t("অনেকগুলো আবেদন জমা হয়েছে। পরে চেষ্টা করুন।"));
  }
  const parsed = admissionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("আবেদনের সব তথ্য ঠিকভাবে পূরণ করুন।"));
  const store = await getStore();
  try {
    const settings = await store.getSettings();
    if (!settings.admissionOpen) {
      return fail(409, "admission_closed", t("এই মুহূর্তে ভর্তি বন্ধ আছে।"));
    }
    const { paymentMethod, ...fields } = parsed.data;
    const email = fields.email.toLowerCase();

    // classApplied must be a real class name, optionally "name (section)".
    const classes = await store.listClasses();
    const cls = resolveClassApplied(classes, fields.classApplied);
    if (!cls) {
      return fail(400, "invalid_class",
        t("সঠিক শ্রেণি বেছে নিন।"));
    }

    // Dedupe: same email + same class with a live application -> 409.
    const existing = await store.listAdmissions();
    const duplicate = existing.some((a) =>
      a.email.toLowerCase() === email &&
      (a.status === "PENDING" || a.status === "SHORTLISTED") &&
      resolveClassApplied(classes, a.classApplied)?.id === cls.id);
    if (duplicate) {
      return fail(409, "duplicate_admission",
        t("এই ইমেইল দিয়ে এই শ্রেণিতে আগেই একটি আবেদন জমা আছে।"));
    }

    // Tracking ID with collision retry.
    const year = dhakaTodayISO().slice(0, 4);
    let trackingId = "";
    for (let attempt = 0; attempt < 10; attempt++) {
      const candidate = `ADM-${year}-${trackingSuffix()}`;
      if (!(await store.getAdmissionByTracking(candidate))) {
        trackingId = candidate;
        break;
      }
    }
    if (!trackingId) return fail(500, "server_error", t("আবার চেষ্টা করুন।"));

    const id = uid("adm");
    const base = {
      id,
      trackingId,
      ...fields,
      email,
      dateOfBirth: fields.dateOfBirth ?? null,
      previousSchool: fields.previousSchool ?? null,
      applicantNameEn: seededEn(fields.applicantName) ?? (/^[\x00-\x7F]+$/.test(fields.applicantName) ? fields.applicantName : ""),
      classAppliedEn: cls.nameEn ?? "",
      guardianNameEn: seededEn(fields.guardianName) ?? (/^[\x00-\x7F]+$/.test(fields.guardianName) ? fields.guardianName : ""),
      previousSchoolEn: fields.previousSchool ? (seededEn(fields.previousSchool) ?? (/^[\x00-\x7F]+$/.test(fields.previousSchool) ? fields.previousSchool : "")) : "",
      previousResult: fields.previousResult ?? null,
      photoName: fields.photoName ?? null,
      status: "PENDING" as const,
      studentId: null,
      createdAt: new Date().toISOString(),
    };

    if (!isDemoMode()) {
      // No real gateway configured: save the application unpaid and say so.
      const admission = await store.createAdmission({
        ...base, paymentStatus: "PENDING",
      });
      await audit(null, "CREATE", "Admission", admission.id,
        t("{name} — {classApplied} ({trackingId}, পেমেন্ট বাকি)", {
          name: admission.applicantName, classApplied: admission.classApplied,
          trackingId: admission.trackingId,
        }));
      return NextResponse.json({
        ok: false,
        error: {
          code: "payment_not_configured",
          message: t("অনলাইন পেমেন্ট এখনো চালু হয়নি। আবেদন জমা হয়েছে, ফি অফিসে জমা দিন।"),
        },
        data: { admission, simulatedPayment: false },
      }, { status: 503 });
    }

    // Simulated admission-fee charge (demo mode only).
    const charge = await getGateway().charge({
      invoiceId: id, studentId: "applicant", amount: 500,
      method: paymentMethod, idempotencyKey: `admission-${id}`,
    });
    const admission = await store.createAdmission({
      ...base, paymentStatus: charge.status,
    });
    await audit(null, "CREATE", "Admission", admission.id,
      `${admission.applicantName} — ${admission.classApplied} (${admission.trackingId})`);
    return ok({ admission, simulatedPayment: charge.simulated }, 201);
  } catch (e) {
    return handleStoreError(e, req);
  }
}

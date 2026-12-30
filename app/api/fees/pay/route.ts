import { taka } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { localeFromRequest } from "@/lib/i18n-server";
import {
  audit, fail, handleStoreError, isUniqueError, ok, requireUser,
} from "@/lib/api";
import { getGateway } from "@/lib/payments";
import { getStore, isDemoMode, uid } from "@/lib/store";
import { feePaySchema, validationMessage } from "@/lib/validation";

export async function POST(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const auth = await requireUser(["STUDENT", "GUARDIAN", "ADMIN"], req);
  if ("response" in auth) return auth.response;
  const parsed = feePaySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("পেমেন্টের তথ্য ঠিকভাবে দিন।"));
  const { invoiceId, method, idempotencyKey } = parsed.data;
  const store = await getStore();
  try {
    const invoice = await store.getInvoice(invoiceId);
    if (!invoice) return fail(404, "not_found", t("ইনভয়েস পাওয়া যায়নি।"));

    // Ownership: student pays own invoice, guardian pays own child's.
    if (auth.user.role === "STUDENT") {
      const student = await store.getStudentByUserId(auth.user.id);
      if (!student || student.id !== invoice.studentId) {
        return fail(403, "forbidden", t("এটি আপনার ইনভয়েস নয়।"));
      }
    }
    if (auth.user.role === "GUARDIAN") {
      const guardian = await store.getGuardianByUserId(auth.user.id);
      if (!guardian || guardian.studentId !== invoice.studentId) {
        return fail(403, "forbidden", t("এটি আপনার সন্তানের ইনভয়েস নয়।"));
      }
    }
    if (invoice.status === "WAIVED") {
      return fail(409, "invoice_waived", t("এই ইনভয়েস মওকুফ করা হয়েছে — পেমেন্ট লাগবে না।"));
    }
    if (invoice.status === "PAID") {
      return ok({
        invoice, alreadyPaid: true, trxId: invoice.trxId,
        simulated: isDemoMode(),
      });
    }
    const amount = invoice.amount - invoice.discount;
    if (invoice.discount > invoice.amount || amount <= 0) {
      return fail(409, "invalid_amount",
        t("এই ইনভয়েসের পরিমাণ সঠিক নয় — অফিসে যোগাযোগ করুন।"));
    }
    if (!isDemoMode()) {
      // No real gateway configured: leave the invoice unpaid.
      return fail(503, "payment_not_configured",
        t("অনলাইন পেমেন্ট এখনো চালু হয়নি। ফি অফিসে জমা দিন।"));
    }
    const charge = await getGateway().charge({
      invoiceId, studentId: invoice.studentId, amount, method, idempotencyKey,
    });
    if (charge.status !== "PAID") {
      return fail(402, "payment_failed", t("পেমেন্ট সম্পন্ন হয়নি। আবার চেষ্টা করুন।"));
    }
    // Idempotency: same trx on another invoice is a conflict; same
    // invoice means this payment already went through.
    const existing = await store.findPaymentByTrx(charge.trxId);
    if (existing && existing.invoiceId !== invoiceId) {
      return fail(409, "trx_conflict",
        t("এই পেমেন্ট অন্য ইনভয়েসে ব্যবহৃত হয়েছে।"));
    }
    if (!existing) {
      try {
        await store.createPayment({
          id: uid("pay"), invoiceId, studentId: invoice.studentId,
          amount, method, trxId: charge.trxId, status: "PAID",
          createdAt: new Date().toISOString(),
        });
      } catch (e) {
        if (!isUniqueError(e)) throw e;
        const raced = await store.findPaymentByTrx(charge.trxId);
        if (raced && raced.invoiceId !== invoiceId) {
          return fail(409, "trx_conflict",
            t("এই পেমেন্ট অন্য ইনভয়েসে ব্যবহৃত হয়েছে।"));
        }
      }
    }
    const paid = await store.markInvoicePaid(invoiceId, charge.trxId, method);
    if (paid.status !== "PAID") {
      return fail(409, "invoice_not_payable",
        t("এই ইনভয়েস এখন পরিশোধ করা যাবে না।"));
    }
    const student = await store.getStudent(invoice.studentId);
    await audit(auth.user, "PAY", "FeeInvoice", invoiceId,
      `${student?.studentCode ?? invoice.studentId}: ${taka(amount, locale)} (${method}, ${charge.trxId}, simulated)`);
    return ok({
      invoice: paid, trxId: charge.trxId, simulated: charge.simulated,
      ...(existing ? { alreadyPaid: true } : {}),
    });
  } catch (e) {
    return handleStoreError(e, req);
  }
}

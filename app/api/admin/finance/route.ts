import { num } from "@/lib/format";
import { translator } from "@/lib/i18n";
import { localeFromRequest } from "@/lib/i18n-server";
import { audit, fail, handleStoreError, ok, requireUser } from "@/lib/api";
import { getStore, uid } from "@/lib/store";
import { invoiceGenerateSchema, validationMessage } from "@/lib/validation";
import { z } from "zod";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const store = await getStore();
  const [invoices, students] = await Promise.all([store.listInvoices(), store.listStudents()]);
  const names = new Map<string, string>();
  for (const s of students) names.set(s.id, (await store.findUserById(s.userId))?.name ?? s.studentCode);
  const paid = invoices.filter((i) => i.status === "PAID");
  const due = invoices.filter((i) => i.status !== "PAID" && i.status !== "WAIVED");
  return ok({
    invoices: invoices.map((i) => ({ ...i, studentName: names.get(i.studentId) ?? "—" })),
    summary: {
      collected: paid.reduce((s, i) => s + i.amount - i.discount, 0),
      due: due.reduce((s, i) => s + i.amount - i.discount, 0),
      paidCount: paid.length, dueCount: due.length,
    },
  });
}

export async function POST(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const parsed = invoiceGenerateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("মাস, বছর ও পরিমাণ ঠিকভাবে দিন।"));
  const store = await getStore();
  try {
    const settings = await store.getSettings();
    const amount = parsed.data.amount ?? settings.monthlyFeeDefault;
    const discount = parsed.data.discount ?? 0;
    if (amount <= 0) {
      return fail(400, "invalid_amount", t("ফির পরিমাণ ০-এর বেশি হতে হবে।"));
    }
    if (discount > amount) {
      return fail(400, "invalid_discount", t("ছাড় ফির পরিমাণের বেশি হতে পারে না।"));
    }
    const students = await store.listStudents();
    const created = await store.createInvoicesBulk(students.map((s) => ({
      id: uid("inv"), studentId: s.id,
      month: parsed.data.month, year: parsed.data.year,
      amount, discount,
      dueDate: new Date(Date.UTC(parsed.data.year, parsed.data.month - 1, 28)).toISOString(),
      status: "DUE" as const, paidAt: null, trxId: null, method: null,
    })));
    await audit(auth.user, "GENERATE", "FeeInvoice", null,
      t("{month}/{year}: {created}টি ইনভয়েস", {
        month: num(parsed.data.month, locale),
        year: num(parsed.data.year, locale),
        created: num(created, locale),
      }));
    return ok({ created });
  } catch (e) {
    return handleStoreError(e, req);
  }
}

const verifySchema = z.object({ invoiceId: z.string().min(1) });

export async function PATCH(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const parsed = verifySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("ইনভয়েস বেছে নিন।"));
  const store = await getStore();
  try {
    const invoice = await store.getInvoice(parsed.data.invoiceId);
    if (!invoice) return fail(404, "not_found", t("ইনভয়েস পাওয়া যায়নি।"));
    if (invoice.status === "WAIVED") {
      return fail(409, "invoice_waived", t("এই ইনভয়েস মওকুফ করা হয়েছে।"));
    }
    if (invoice.status === "PAID") return ok({ invoice, alreadyPaid: true });
    const amount = invoice.amount - invoice.discount;
    if (invoice.discount > invoice.amount || amount <= 0) {
      return fail(409, "invalid_amount", t("এই ইনভয়েসের পরিমাণ সঠিক নয়।"));
    }
    const trxId = `OFFLINE-${globalThis.crypto.randomUUID().slice(0, 13).toUpperCase()}`;
    await store.createPayment({
      id: uid("pay"), invoiceId: invoice.id, studentId: invoice.studentId,
      amount, method: "offline",
      trxId, status: "PAID", createdAt: new Date().toISOString(),
    });
    const paid = await store.markInvoicePaid(invoice.id, trxId, "offline");
    if (paid.status !== "PAID") {
      return fail(409, "invoice_not_payable", t("এই ইনভয়েস এখন পরিশোধ করা যাবে না।"));
    }
    await audit(auth.user, "VERIFY_OFFLINE", "FeeInvoice", invoice.id, trxId);
    return ok({ invoice: paid });
  } catch (e) {
    return handleStoreError(e, req);
  }
}

"use client";

/**
 * All client-side interactive pieces for the portals (student / teacher /
 * guardian / admin). Server pages pass plain data in; every mutation goes
 * through the REST APIs, shows calm Bangla feedback, guards double-submit
 * and calls router.refresh() so server data re-renders.
 */
import { useRouter } from "next/navigation";
import {
  useEffect, useId, useRef, useState, type FormEvent, type ReactNode,
} from "react";
import QRCode from "qrcode";
import { useLocale, useT } from "@/components/locale";
import { monthName, num as fmtNum, taka } from "@/lib/format";
import { tr, type Locale } from "@/lib/i18n";
import { gradeFor } from "@/lib/grades";
import { locField } from "@/lib/loc";
import type {
  AttendanceStatus, GalleryItem, Notice, SchoolEvent, SiteSettings,
} from "@/lib/types";

/* ------------------------------------------------------------------ */
/* shared helpers                                                      */
/* ------------------------------------------------------------------ */

const tap = { minHeight: 44 } as const;

async function api<T>(url: string, method: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("সংযোগে সমস্যা হচ্ছে। ইন্টারনেট দেখে আবার চেষ্টা করুন।");
  }
  const json = (await res.json().catch(() => null)) as
    | { ok: boolean; data?: T; error?: { message?: string } }
    | null;
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error?.message ?? "কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।");
  }
  return json.data as T;
}

function Msg({ error, success }: { error?: string; success?: string }) {
  // t() here also translates Bangla messages returned by the APIs.
  const t = useT();
  if (error) {
    return (
      <p role="alert" className="mt-3 font-semibold" style={{ color: "#e11d48" }}>
        {t(error)}
      </p>
    );
  }
  if (success) {
    return (
      <p role="status" className="mt-3 font-semibold" style={{ color: "#059669" }}>
        {t(success)}
      </p>
    );
  }
  return null;
}

function Field({ label, htmlFor, children }: {
  label: string; htmlFor: string; children: ReactNode;
}) {
  const t = useT();
  return (
    <div className="field">
      <label className="label" htmlFor={htmlFor}>{t(label)}</label>
      {children}
    </div>
  );
}

/**
 * Synchronous double-submit guard. The `busy` state alone is not enough:
 * two clicks in the same tick both read the stale `busy === false` closure
 * before React re-renders, so every mutation also takes this ref lock.
 */
function useSubmitGuard() {
  const locked = useRef(false);
  return {
    tryStart(): boolean {
      if (locked.current) return false;
      locked.current = true;
      return true;
    },
    done(): void {
      locked.current = false;
    },
  };
}

interface Option { id: string; label: string }
interface StudentLite { id: string; name: string; rollNo: number; studentCode: string }

/* ------------------------------------------------------------------ */
/* real QR code + fee receipt (screen + print-only duplicate)          */
/* ------------------------------------------------------------------ */

export function QrImage({ text, label, size = 112 }: {
  text: string; label: string; size?: number;
}) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(text, { width: size * 2, margin: 1 })
      .then((url) => { if (live) setSrc(url); })
      .catch(() => { if (live) setSrc(""); });
    return () => { live = false; };
  }, [text, size]);
  if (!src) {
    return (
      <div role="img" aria-label={label}
        style={{ width: size, height: size, background: "#fff" }} />
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- generated data URL
    <img src={src} width={size} height={size} alt={label} />
  );
}

const methodLabels: Record<string, string> = {
  bkash: "বিকাশ", nagad: "নগদ", card: "কার্ড",
  offline: "অফিসে নগদ", cash: "নগদ (ক্যাশ)",
};
export const feeMethodLabel = (
  method: string | null | undefined,
  locale: Locale = "bn",
) => {
  const label = methodLabels[(method ?? "").toLowerCase()];
  return label ? tr(locale, label) : method ?? "—";
};

/**
 * When printing a receipt we add `printing-receipt` to <body> and
 * `receipt-target` to that receipt's .print-area duplicate; this CSS then
 * hides everything else so only the one receipt prints (the global print
 * rules in globals.css only hide header/footer/.no-print).
 */
const receiptPrintCss = `@media print {
  body.printing-receipt * { visibility: hidden !important; }
  body.printing-receipt .receipt-target,
  body.printing-receipt .receipt-target * { visibility: visible !important; }
  body.printing-receipt .receipt-target {
    display: block !important; position: absolute; top: 0; left: 0;
    width: 100%; color: #000;
  }
}`;

export function FeeReceipt({ schoolName, studentName, period, amount,
  methodLabel, trxId, paidAtLabel, heading, children }: {
  schoolName: string;
  studentName: string;
  period: string;
  amount: number;
  methodLabel: string;
  trxId: string;
  paidAtLabel: string;
  heading: string;
  children?: ReactNode;
}) {
  const t = useT();
  const locale = useLocale();
  const printId = `receipt-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const qrText =
    `TrxID: ${trxId} | ${schoolName} | ${studentName} | ${period} | ${taka(amount, locale)}`;

  function printReceipt() {
    const el = document.getElementById(printId);
    if (!el) return;
    document.body.classList.add("printing-receipt");
    el.classList.add("receipt-target");
    const cleanup = () => {
      document.body.classList.remove("printing-receipt");
      el.classList.remove("receipt-target");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
  }

  const body = (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <div className="font-bold" style={{ color: "#059669" }}>{heading}</div>
        <dl className="text-sm mt-2 space-y-1">
          <div><dt className="inline muted">{t("প্রতিষ্ঠান:")} </dt><dd className="inline font-semibold break-words">{schoolName}</dd></div>
          <div><dt className="inline muted">{t("শিক্ষার্থী:")} </dt><dd className="inline font-semibold break-words">{studentName}</dd></div>
          <div><dt className="inline muted">{t("মাস:")} </dt><dd className="inline font-semibold">{period}</dd></div>
          <div><dt className="inline muted">{t("পরিমাণ:")} </dt><dd className="inline font-semibold">{taka(amount, locale)}</dd></div>
          <div><dt className="inline muted">{t("মাধ্যম:")} </dt><dd className="inline font-semibold">{methodLabel}</dd></div>
          <div><dt className="inline muted">TrxID: </dt><dd className="inline font-semibold break-all">{trxId}</dd></div>
          <div><dt className="inline muted">{t("সময়:")} </dt><dd className="inline font-semibold">{paidAtLabel}</dd></div>
        </dl>
      </div>
      <div className="bg-white p-2 rounded-2xl shrink-0">
        <QrImage text={qrText} label={t("রসিদ QR কোড, TrxID {trxId}", { trxId })} />
      </div>
    </div>
  );

  return (
    <div className="mt-4">
      <style>{receiptPrintCss}</style>
      <div className="rounded-2xl p-4" style={{ background: "var(--chip)" }}>
        {body}
        <div className="flex flex-wrap gap-2 mt-4 no-print">
          <button type="button" className="btn btn-sm" style={tap}
            onClick={printReceipt}>
            {t("রসিদ প্রিন্ট / PDF")}
          </button>
          {children}
        </div>
      </div>
      {/* print-only duplicate: only this prints (see receiptPrintCss) */}
      <div className="print-area" id={printId} aria-hidden>
        <div style={{ border: "1px solid #999", padding: 20 }}>{body}</div>
      </div>
    </div>
  );
}

/** "View / print receipt" toggle for an already-paid invoice (reprint). */
export function PaidReceiptButton({ invoice, studentName, schoolName }: {
  invoice: {
    month: number; year: number; amount: number; discount: number;
    trxId: string | null; method: string | null; paidAt: string | null;
  };
  studentName: string;
  schoolName: string;
}) {
  const t = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3">
      <button type="button" className="btn btn-sm" style={tap}
        aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {open ? t("রসিদ বন্ধ করুন") : t("🧾 রসিদ দেখুন / প্রিন্ট")}
      </button>
      {open ? (
        <FeeReceipt
          heading={t("✓ ফি পরিশোধের রসিদ")}
          schoolName={schoolName}
          studentName={studentName}
          period={`${monthName(invoice.month, locale)} ${invoice.year}`}
          amount={invoice.amount - invoice.discount}
          methodLabel={feeMethodLabel(invoice.method, locale)}
          trxId={invoice.trxId ?? "—"}
          paidAtLabel={invoice.paidAt
            ? new Date(invoice.paidAt).toLocaleString(locale === "en" ? "en-GB" : "bn-BD") : "—"}
        />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* password change (guardian profile + must-change banner)             */
/* ------------------------------------------------------------------ */

export function PasswordForm({ onDone }: { onDone?: () => void }) {
  const t = useT();
  const router = useRouter();
  const guard = useSubmitGuard();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(""); setSuccess("");
    if (!currentPassword) {
      setError(t("বর্তমান (অস্থায়ী) পাসওয়ার্ডটি দিন।"));
      return;
    }
    if (newPassword.length < 8) {
      setError(t("নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।"));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t("নতুন পাসওয়ার্ড দুইবার একইভাবে লিখুন।"));
      return;
    }
    if (newPassword === currentPassword) {
      setError(t("নতুন পাসওয়ার্ড আগেরটির থেকে আলাদা হতে হবে।"));
      return;
    }
    if (!guard.tryStart()) return;
    setBusy(true);
    try {
      await api("/api/profile", "PATCH", { currentPassword, newPassword });
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
      setSuccess(t("✓ পাসওয়ার্ড বদলে গেছে। এখন থেকে নতুন পাসওয়ার্ড দিয়ে লগইন করুন।"));
      onDone?.();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("পাসওয়ার্ড বদলানো যায়নি। আবার চেষ্টা করুন।"));
    } finally {
      guard.done();
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} aria-label={t("পাসওয়ার্ড বদলান")}>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-4">
        <Field label={t("বর্তমান পাসওয়ার্ড")} htmlFor="pw-current">
          <input id="pw-current" className="input" type="password"
            value={currentPassword} autoComplete="current-password"
            onChange={(e) => setCurrentPassword(e.target.value)} />
        </Field>
        <Field label={t("নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)")} htmlFor="pw-new">
          <input id="pw-new" className="input" type="password"
            value={newPassword} autoComplete="new-password"
            onChange={(e) => setNewPassword(e.target.value)} />
        </Field>
        <Field label={t("নতুন পাসওয়ার্ড আবার লিখুন")} htmlFor="pw-confirm">
          <input id="pw-confirm" className="input" type="password"
            value={confirmPassword} autoComplete="new-password"
            onChange={(e) => setConfirmPassword(e.target.value)} />
        </Field>
      </div>
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? t("বদলানো হচ্ছে…") : t("পাসওয়ার্ড বদলান")}
      </button>
      <Msg error={error} success={success} />
    </form>
  );
}

/** Shown in the portal layout while the account still has a temp password. */
export function PasswordChangeBanner() {
  const t = useT();
  const [done, setDone] = useState(false);
  if (done) {
    return (
      <div className="card p-5 mb-6 view-in" role="status">
        <span className="font-bold" style={{ color: "#059669" }}>
          {t("✓ পাসওয়ার্ড বদলে গেছে — এখন থেকে নতুন পাসওয়ার্ড দিয়ে লগইন করুন।")}
        </span>
      </div>
    );
  }
  return (
    <div className="card p-5 mb-6 view-in" role="alert"
      style={{ borderColor: "rgba(217,119,6,.55)" }}>
      <div className="font-bold text-lg">{t("🔐 নিরাপত্তার জন্য পাসওয়ার্ড বদলান")}</div>
      <p className="muted text-sm mt-1 mb-4">
        {t("আপনি অস্থায়ী পাসওয়ার্ড দিয়ে লগইন করেছেন। নিজের পছন্দের নতুন পাসওয়ার্ড সেট করে নিন — অস্থায়ী পাসওয়ার্ডটি আর কাজ করবে না।")}
      </p>
      <PasswordForm onDone={() => setDone(true)} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* fee payment (student + guardian)                                    */
/* ------------------------------------------------------------------ */

const payMethods = [
  { id: "bkash", label: "বিকাশ" },
  { id: "nagad", label: "নগদ" },
  { id: "card", label: "কার্ড" },
] as const;

export function FeePayForm({ invoice, studentName, schoolName }: {
  invoice: { id: string; month: number; year: number; amount: number; discount: number };
  studentName: string;
  schoolName: string;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [method, setMethod] = useState<(typeof payMethods)[number]["id"]>("bkash");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<{
    trxId: string; methodLabel: string; paidAt: string;
  } | null>(null);
  const idempotencyKey = useRef<string>("");
  const guard = useSubmitGuard();
  const payable = invoice.amount - invoice.discount;
  const period = `${monthName(invoice.month, locale)} ${invoice.year}`;

  async function pay() {
    if (busy || !guard.tryStart()) return;
    setBusy(true);
    setError("");
    if (!idempotencyKey.current) idempotencyKey.current = crypto.randomUUID();
    try {
      const data = await api<{ trxId?: string; invoice: { trxId: string | null } }>(
        "/api/fees/pay", "POST",
        { invoiceId: invoice.id, method, idempotencyKey: idempotencyKey.current },
      );
      setReceipt({
        trxId: data.trxId ?? data.invoice.trxId ?? "—",
        methodLabel: payMethods.find((m) => m.id === method)?.label ?? method,
        paidAt: new Date().toLocaleString(locale === "en" ? "en-GB" : "bn-BD"),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : t("পেমেন্ট সম্পন্ন হয়নি। আবার চেষ্টা করুন।"));
    } finally {
      guard.done();
      setBusy(false);
    }
  }

  if (receipt) {
    return (
      <FeeReceipt
        heading={t("✓ পেমেন্ট সফল হয়েছে")}
        schoolName={schoolName}
        studentName={studentName}
        period={period}
        amount={payable}
        methodLabel={t("{method} (সিমুলেটেড)", { method: t(receipt.methodLabel) })}
        trxId={receipt.trxId}
        paidAtLabel={receipt.paidAt}
      >
        <button type="button" className="btn btn-sm btn-primary" style={tap}
          onClick={() => router.refresh()}>
          {t("সম্পন্ন")}
        </button>
      </FeeReceipt>
    );
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("পেমেন্টের মাধ্যম বেছে নিন")}>
        {payMethods.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={method === m.id}
            className={`chip ${method === m.id ? "active" : ""}`}
            style={tap}
            disabled={busy}
            onClick={() => setMethod(m.id)}
          >
            {t("{method} (সিমুলেটেড)", { method: t(m.label) })}
          </button>
        ))}
      </div>
      <p className="muted text-sm mt-2">
        {t("ডেমো পেমেন্ট — আসল টাকা কাটা হবে না। পেমেন্ট গেটওয়ে যুক্ত হলে এখান থেকেই সরাসরি পরিশোধ করা যাবে।")}
      </p>
      <button type="button" className="btn btn-primary mt-3 w-full sm:w-auto"
        disabled={busy} onClick={() => void pay()}
        aria-label={t("{period}-এর ফি {amount} পরিশোধ করুন", { period, amount: taka(payable, locale) })}>
        {busy ? t("পেমেন্ট হচ্ছে…") : t("{amount} পরিশোধ করুন", { amount: taka(payable, locale) })}
      </button>
      <Msg error={error} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* student profile                                                     */
/* ------------------------------------------------------------------ */

const sensitiveFields = [
  { id: "rollNo", label: "রোল নম্বর" },
  { id: "classId", label: "শ্রেণি" },
  { id: "dateOfBirth", label: "জন্মতারিখ" },
  { id: "bloodGroup", label: "রক্তের গ্রুপ" },
] as const;

export function ProfileForm({ initial }: {
  initial: { name: string; phone: string; address: string };
}) {
  const t = useT();
  const router = useRouter();
  const guard = useSubmitGuard();
  const reqGuard = useSubmitGuard();
  const [name, setName] = useState(initial.name);
  const [phone, setPhone] = useState(initial.phone);
  const [address, setAddress] = useState(initial.address);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [reqField, setReqField] = useState<(typeof sensitiveFields)[number]["id"]>("bloodGroup");
  const [reqValue, setReqValue] = useState("");
  const [reqBusy, setReqBusy] = useState(false);
  const [reqError, setReqError] = useState("");
  const [reqSuccess, setReqSuccess] = useState("");

  async function save(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(""); setSuccess("");
    if (newPassword && newPassword.length < 8) {
      setError(t("নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।"));
      return;
    }
    if (newPassword && !currentPassword) {
      setError(t("পাসওয়ার্ড বদলাতে বর্তমান পাসওয়ার্ড দিন।"));
      return;
    }
    const body: Record<string, string> = {};
    if (name.trim() && name.trim() !== initial.name) body.name = name.trim();
    if (phone.trim() && phone.trim() !== initial.phone) body.phone = phone.trim();
    if (address.trim() !== initial.address) body.address = address.trim();
    if (newPassword) {
      body.currentPassword = currentPassword;
      body.newPassword = newPassword;
    }
    if (Object.keys(body).length === 0) {
      setSuccess(t("কোনো পরিবর্তন নেই — সব আগের মতোই আছে।"));
      return;
    }
    if (!guard.tryStart()) return;
    setBusy(true);
    try {
      await api("/api/profile", "PATCH", body);
      setCurrentPassword(""); setNewPassword("");
      setSuccess(t("✓ প্রোফাইল সংরক্ষিত হয়েছে।"));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।"));
    } finally {
      guard.done();
      setBusy(false);
    }
  }

  async function requestChange(e: FormEvent) {
    e.preventDefault();
    if (reqBusy) return;
    setReqError(""); setReqSuccess("");
    if (!reqValue.trim()) {
      setReqError(t("নতুন মানটি লিখুন।"));
      return;
    }
    if (!reqGuard.tryStart()) return;
    setReqBusy(true);
    try {
      await api("/api/profile", "POST", { field: reqField, requestedValue: reqValue.trim() });
      setReqValue("");
      setReqSuccess(t("✓ অনুরোধ পাঠানো হয়েছে। অ্যাডমিন যাচাই করে সিদ্ধান্ত জানাবেন।"));
      router.refresh();
    } catch (err) {
      setReqError(err instanceof Error ? err.message : t("অনুরোধ পাঠানো যায়নি। আবার চেষ্টা করুন।"));
    } finally {
      reqGuard.done();
      setReqBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={(e) => void save(e)} aria-label={t("প্রোফাইল সম্পাদনা")}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
          <Field label={t("নাম")} htmlFor="pf-name">
            <input id="pf-name" className="input" value={name} autoComplete="name"
              onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label={t("মোবাইল নম্বর")} htmlFor="pf-phone">
            <input id="pf-phone" className="input" value={phone} inputMode="tel"
              autoComplete="tel" onChange={(e) => setPhone(e.target.value)} />
          </Field>
        </div>
        <Field label={t("ঠিকানা")} htmlFor="pf-address">
          <input id="pf-address" className="input" value={address} autoComplete="street-address"
            onChange={(e) => setAddress(e.target.value)} />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
          <Field label={t("বর্তমান পাসওয়ার্ড (বদলাতে চাইলে)")} htmlFor="pf-current">
            <input id="pf-current" className="input" type="password" value={currentPassword}
              autoComplete="current-password"
              onChange={(e) => setCurrentPassword(e.target.value)} />
          </Field>
          <Field label={t("নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)")} htmlFor="pf-new">
            <input id="pf-new" className="input" type="password" value={newPassword}
              autoComplete="new-password"
              onChange={(e) => setNewPassword(e.target.value)} />
          </Field>
        </div>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? t("সংরক্ষণ হচ্ছে…") : t("সংরক্ষণ করুন")}
        </button>
        <Msg error={error} success={success} />
      </form>

      <form onSubmit={(e) => void requestChange(e)}
        className="rounded-2xl p-4" style={{ background: "var(--chip)" }}
        aria-label={t("সংবেদনশীল তথ্য বদলের অনুরোধ")}>
        <div className="font-bold">{t("রোল / শ্রেণি / জন্মতারিখ / রক্তের গ্রুপ বদল")}</div>
        <p className="muted text-sm mt-1">
          {t("এই তথ্যগুলো সরাসরি বদলানো যায় না — অনুরোধ পাঠালে অ্যাডমিন যাচাই করে অনুমোদন দেবেন।")}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 mt-3">
          <Field label={t("কোন তথ্য")} htmlFor="pf-req-field">
            <select id="pf-req-field" className="select" value={reqField}
              onChange={(e) => setReqField(e.target.value as typeof reqField)}>
              {sensitiveFields.map((f) => (
                <option key={f.id} value={f.id}>{t(f.label)}</option>
              ))}
            </select>
          </Field>
          <Field label={t("নতুন মান")} htmlFor="pf-req-value">
            <input id="pf-req-value" className="input" value={reqValue}
              placeholder={t("যেমন: B+ / ২০১২-০৫-১৪")}
              onChange={(e) => setReqValue(e.target.value)} />
          </Field>
        </div>
        <button type="submit" className="btn" disabled={reqBusy}>
          {reqBusy ? t("পাঠানো হচ্ছে…") : t("অনুরোধ পাঠান")}
        </button>
        <Msg error={reqError} success={reqSuccess} />
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* assignment submission (student)                                     */
/* ------------------------------------------------------------------ */

export function SubmissionForm({ assignmentId, existingContent }: {
  assignmentId: string;
  existingContent?: string;
}) {
  const t = useT();
  const router = useRouter();
  const guard = useSubmitGuard();
  const [content, setContent] = useState(existingContent ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const id = `sub-${assignmentId}`;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(""); setSuccess("");
    if (!content.trim()) {
      setError(t("জমা দেওয়ার লেখাটি লিখুন।"));
      return;
    }
    if (!guard.tryStart()) return;
    setBusy(true);
    try {
      await api("/api/assignments", "POST",
        { kind: "submission", assignmentId, content: content.trim() });
      setSuccess(t("✓ জমা দেওয়া হয়েছে।"));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("জমা দেওয়া যায়নি। আবার চেষ্টা করুন।"));
    } finally {
      guard.done();
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="mt-3">
      <Field label={existingContent ? t("আপনার জমা (বদলাতে চাইলে সম্পাদনা করুন)") : t("আপনার উত্তর / কাজ")} htmlFor={id}>
        <textarea id={id} className="textarea" value={content}
          placeholder={t("এখানে লিখে জমা দিন…")}
          onChange={(e) => setContent(e.target.value)} />
      </Field>
      <button type="submit" className="btn btn-primary btn-sm" style={tap} disabled={busy}>
        {busy ? t("জমা হচ্ছে…") : existingContent ? t("আবার জমা দিন") : t("জমা দিন")}
      </button>
      <Msg error={error} success={success} />
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* leave request (student + teacher)                                   */
/* ------------------------------------------------------------------ */

export function LeaveForm() {
  const t = useT();
  const router = useRouter();
  const guard = useSubmitGuard();
  const today = new Date().toISOString().slice(0, 10);
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(""); setSuccess("");
    if (!fromDate || !toDate) {
      setError(t("ছুটির তারিখ বেছে নিন।"));
      return;
    }
    if (toDate < fromDate) {
      setError(t("শেষ তারিখ শুরুর তারিখের আগে হতে পারে না।"));
      return;
    }
    if (reason.trim().length < 3) {
      setError(t("ছুটির কারণটি লিখুন।"));
      return;
    }
    if (!guard.tryStart()) return;
    setBusy(true);
    try {
      await api("/api/leave", "POST", { fromDate, toDate, reason: reason.trim() });
      setReason("");
      setSuccess(t("✓ ছুটির আবেদন পাঠানো হয়েছে। সিদ্ধান্ত হলে এখানেই দেখতে পাবেন।"));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("আবেদন পাঠানো যায়নি। আবার চেষ্টা করুন।"));
    } finally {
      guard.done();
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} aria-label={t("ছুটির আবেদন")}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
        <Field label={t("কবে থেকে")} htmlFor="lv-from">
          <input id="lv-from" className="input" type="date" value={fromDate}
            onChange={(e) => setFromDate(e.target.value)} />
        </Field>
        <Field label={t("কবে পর্যন্ত")} htmlFor="lv-to">
          <input id="lv-to" className="input" type="date" value={toDate} min={fromDate}
            onChange={(e) => setToDate(e.target.value)} />
        </Field>
      </div>
      <Field label={t("কারণ")} htmlFor="lv-reason">
        <textarea id="lv-reason" className="textarea" value={reason}
          placeholder={t("ছুটির কারণ লিখুন…")}
          onChange={(e) => setReason(e.target.value)} />
      </Field>
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? t("পাঠানো হচ্ছে…") : t("আবেদন পাঠান")}
      </button>
      <Msg error={error} success={success} />
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* attendance (teacher)                                                */
/* ------------------------------------------------------------------ */

const attOptions: { id: AttendanceStatus; label: string; bg: string }[] = [
  { id: "PRESENT", label: "উপস্থিত", bg: "#059669" },
  { id: "ABSENT", label: "অনুপস্থিত", bg: "#e11d48" },
  { id: "LATE", label: "দেরি", bg: "#d97706" },
];

export function AttendanceForm({ classes, studentsByClass, initialClassId, initialDate, initialRows }: {
  classes: Option[];
  studentsByClass: Record<string, StudentLite[]>;
  initialClassId: string;
  initialDate: string;
  initialRows: { studentId: string; status: AttendanceStatus }[];
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const guard = useSubmitGuard();
  // Sequence token: only the latest class/date load may apply its result,
  // so a slow earlier response can never overwrite a newer selection.
  const loadSeq = useRef(0);
  const [classId, setClassId] = useState(initialClassId);
  const [date, setDate] = useState(initialDate);
  const [roster, setRoster] = useState<StudentLite[]>(
    studentsByClass[initialClassId] ?? []);
  const [status, setStatus] = useState<Record<string, AttendanceStatus>>(() =>
    Object.fromEntries(initialRows.map((r) => [r.studentId, r.status])));
  // Snapshot of what is actually saved on the server for class+date.
  const [saved, setSaved] = useState<Record<string, AttendanceStatus>>(() =>
    Object.fromEntries(initialRows.map((r) => [r.studentId, r.status])));
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const students = roster;
  const savedCount = Object.keys(saved).length;
  const dirty = students.some(
    (st) => (status[st.id] ?? "PRESENT") !== (saved[st.id] ?? "PRESENT"));

  async function load(nextClassId: string, nextDate: string) {
    const seq = ++loadSeq.current;
    setLoading(true);
    setError(""); setSuccess("");
    setRoster(studentsByClass[nextClassId] ?? []);
    try {
      const data = await api<{
        rows: { studentId: string; status: AttendanceStatus }[];
        students?: StudentLite[];
      }>(
        `/api/attendance?classId=${encodeURIComponent(nextClassId)}&date=${encodeURIComponent(nextDate)}`,
        "GET",
      );
      if (seq !== loadSeq.current) return; // stale response — ignore
      const map = Object.fromEntries(data.rows.map((r) => [r.studentId, r.status]));
      setStatus(map);
      setSaved(map);
      if (data.students && data.students.length > 0) {
        setRoster(data.students.map((st) => ({
          id: st.id,
          name: st.name ?? "—",
          rollNo: st.rollNo ?? 0,
          studentCode: st.studentCode ?? "",
        })));
      }
    } catch (err) {
      if (seq !== loadSeq.current) return;
      setStatus({});
      setSaved({});
      setError(err instanceof Error ? err.message : t("উপস্থিতি লোড করা যায়নি।"));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }

  function switchTo(nextClassId: string, nextDate: string) {
    if (nextClassId === classId && nextDate === date) return;
    if (dirty && !window.confirm(
      t("অসংরক্ষিত পরিবর্তন আছে। শ্রেণি/তারিখ বদলালে সেগুলো হারিয়ে যাবে। তবু বদলাবেন?"),
    )) {
      return; // keep current selection (controlled inputs revert)
    }
    setClassId(nextClassId);
    setDate(nextDate);
    if (nextDate) void load(nextClassId, nextDate);
  }

  async function save() {
    if (busy || students.length === 0 || !guard.tryStart()) return;
    setBusy(true);
    setError(""); setSuccess("");
    try {
      const rows = students.map((st) => ({
        studentId: st.id,
        status: status[st.id] ?? ("PRESENT" as AttendanceStatus),
      }));
      const data = await api<{ saved: number; absent: number }>(
        "/api/attendance", "POST", { classId, date, rows });
      const map = Object.fromEntries(rows.map((r) => [r.studentId, r.status]));
      setStatus(map);
      setSaved(map);
      setSuccess(t("✓ {saved} জনের উপস্থিতি সংরক্ষিত হয়েছে (অনুপস্থিত {absent} জন)।", { saved: fmtNum(data.saved, locale), absent: fmtNum(data.absent, locale) }));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।"));
    } finally {
      guard.done();
      setBusy(false);
    }
  }

  const counts = attOptions.map((o) => ({
    ...o,
    n: students.filter((st) => (status[st.id] ?? "PRESENT") === o.id).length,
  }));

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
        <Field label={t("শ্রেণি")} htmlFor="att-class">
          <select id="att-class" className="select" value={classId} disabled={busy}
            onChange={(e) => switchTo(e.target.value, date)}>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </Field>
        <Field label={t("তারিখ")} htmlFor="att-date">
          <input id="att-date" className="input" type="date" value={date} disabled={busy}
            onChange={(e) => switchTo(classId, e.target.value)} />
        </Field>
      </div>

      <div className="flex flex-wrap gap-2 mb-4" aria-live="polite">
        {counts.map((c) => (
          <span key={c.id} className="chip" style={tap}>{t("{label}: {n} জন", { label: t(c.label), n: fmtNum(c.n, locale) })}</span>
        ))}
        <span className="chip" style={tap}>{t("মোট: {n} জন", { n: fmtNum(students.length, locale) })}</span>
        {loading ? (
          <span className="badge badge-blue">{t("লোড হচ্ছে…")}</span>
        ) : savedCount > 0 ? (
          <span className="badge badge-green">
            {t("✓ সংরক্ষিত উপস্থিতি দেখানো হচ্ছে ({n} জন)", { n: fmtNum(savedCount, locale) })}
          </span>
        ) : (
          <span className="badge badge-amber">
            {t("এই তারিখে এখনো সংরক্ষণ হয়নি — সবাইকে উপস্থিত ধরে দেখানো হচ্ছে")}
          </span>
        )}
        {dirty ? (
          <span className="badge badge-amber">{t("● অসংরক্ষিত পরিবর্তন আছে")}</span>
        ) : null}
      </div>

      {loading ? (
        <div className="skeleton" aria-label={t("লোড হচ্ছে")} />
      ) : students.length === 0 ? (
        <p className="muted">{t("এই শ্রেণিতে এখনো কোনো শিক্ষার্থী নেই।")}</p>
      ) : (
        <ul className="space-y-3">
          {students.map((st) => {
            const current = status[st.id] ?? "PRESENT";
            const savedStatus = saved[st.id];
            const changed = savedStatus !== undefined && savedStatus !== current;
            return (
              <li key={st.id} className="rounded-2xl p-3 sm:p-4"
                style={{ background: "var(--chip)" }}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-bold break-words">{st.name}</div>
                    <div className="muted text-sm">{t("রোল {n}", { n: fmtNum(st.rollNo, locale) })} · {st.studentCode}</div>
                    {changed ? (
                      <span className="badge badge-amber mt-1">
                        {t("বদলেছে (সংরক্ষিত: {label})", { label: t(attOptions.find((o) => o.id === savedStatus)?.label ?? "") })}
                      </span>
                    ) : savedStatus ? (
                      <span className="badge badge-green mt-1">{t("সংরক্ষিত")}</span>
                    ) : null}
                  </div>
                  <div className="flex gap-1.5" role="group"
                    aria-label={t("{name}-এর উপস্থিতি", { name: st.name })}>
                    {attOptions.map((o) => (
                      <button key={o.id} type="button" aria-pressed={current === o.id}
                        className="chip" disabled={busy}
                        style={{
                          ...tap,
                          ...(current === o.id
                            ? { background: o.bg, color: "#fff", border: "none" }
                            : {}),
                        }}
                        onClick={() => setStatus((prev) => ({ ...prev, [st.id]: o.id }))}>
                        {t(o.label)}
                      </button>
                    ))}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <button type="button" className="btn btn-primary mt-5 w-full sm:w-auto"
        disabled={busy || loading || students.length === 0}
        onClick={() => void save()}>
        {busy ? t("সংরক্ষণ হচ্ছে…") : t("উপস্থিতি সংরক্ষণ করুন")}
      </button>
      <Msg error={error} success={success} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* marks entry + CSV import (teacher)                                  */
/* ------------------------------------------------------------------ */

/** Bengali digits (০-৯) to ASCII, so CSVs typed in Bangla still parse. */
const bnToAsciiDigits = (text: string) =>
  text.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));

/** One CSV line split on `delim`, honouring "quoted, fields" and "" escapes. */
function parseCsvLine(line: string, delim: string): string[] {
  const fields: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delim) {
      fields.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  fields.push(cur);
  return fields;
}

export function MarksForm({ exams, subjects, classes, studentsByClass }: {
  exams: Option[];
  subjects: Option[];
  classes: Option[];
  studentsByClass: Record<string, StudentLite[]>;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const guard = useSubmitGuard();
  const loadSeq = useRef(0);
  const [examId, setExamId] = useState(exams[0]?.id ?? "");
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [classId, setClassId] = useState(classes[0]?.id ?? "");
  const [marks, setMarks] = useState<Record<string, string>>({});
  // Snapshot of marks already saved on the server for exam+subject+class.
  const [savedMarks, setSavedMarks] = useState<Record<string, string>>({});
  const [loadingMarks, setLoadingMarks] = useState(false);
  const [loadNote, setLoadNote] = useState("");
  const [csv, setCsv] = useState("");
  const [csvMsg, setCsvMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const students = studentsByClass[classId] ?? [];
  const prefilledCount = Object.keys(savedMarks).length;

  // Whenever exam/subject/class changes, entered marks are cleared (never
  // carried over to another exam/subject) and the marks already saved for
  // the new combination are loaded and prefilled.
  useEffect(() => {
    setMarks({});
    setSavedMarks({});
    setCsvMsg("");
    setSuccess("");
    setLoadNote("");
    if (!examId || !subjectId || !classId) return;
    const seq = ++loadSeq.current;
    setLoadingMarks(true);
    api<{ rows?: { studentId: string; marks: number }[];
          marks?: { studentId: string; marks: number }[] }
        | { studentId: string; marks: number }[]>(
      `/api/marks?examId=${encodeURIComponent(examId)}`
      + `&subjectId=${encodeURIComponent(subjectId)}`
      + `&classId=${encodeURIComponent(classId)}`,
      "GET",
    ).then((data) => {
      if (seq !== loadSeq.current) return; // stale response — ignore
      const rows = Array.isArray(data) ? data : (data.rows ?? data.marks ?? []);
      const map: Record<string, string> = {};
      for (const r of rows) {
        if (r && r.studentId != null && r.marks != null) {
          map[r.studentId] = String(r.marks);
        }
      }
      setMarks(map);
      setSavedMarks(map);
    }).catch(() => {
      if (seq !== loadSeq.current) return;
      setLoadNote("আগের সংরক্ষিত নম্বর লোড করা যায়নি — নতুন করে নম্বর দিয়ে সংরক্ষণ করতে পারবেন।");
    }).finally(() => {
      if (seq === loadSeq.current) setLoadingMarks(false);
    });
  }, [examId, subjectId, classId]);

  function applyCsv(text: string) {
    const clean = text.replace(/^\uFEFF/, ""); // strip BOM from Excel exports
    const byCode = new Map(students.map((st) => [st.studentCode.toLowerCase(), st]));
    const byRoll = new Map(students.map((st) => [String(st.rollNo), st]));
    const next: Record<string, string> = { ...marks };
    const seen = new Set<string>();
    const missed: string[] = [];
    const emptyCells: string[] = [];
    const duplicates: string[] = [];
    for (const rawLine of clean.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      const delim = line.includes("\t") ? "\t"
        : line.includes(";") && !line.includes(",") ? ";" : ",";
      const parts = parseCsvLine(line, delim)
        .map((part) => bnToAsciiDigits(part.trim()));
      if (parts.length < 2) { missed.push(line); continue; }
      const [key, value] = parts;
      if (/^(code|roll|student|marks?|name|রোল|নম্বর|কোড)/i.test(key)) continue;
      const student = byCode.get(key.toLowerCase())
        ?? byRoll.get(key.replace(/^0+(?=\d)/, ""))
        ?? byRoll.get(key);
      if (!student) { missed.push(line); continue; }
      if (value === "") {
        // An empty marks cell means "not entered" — never treat it as 0.
        emptyCells.push(`${student.name} (${line})`);
        continue;
      }
      const num = Number(value);
      if (!Number.isInteger(num) || num < 0 || num > 100) {
        missed.push(line);
        continue;
      }
      if (seen.has(student.id)) duplicates.push(line);
      seen.add(student.id);
      next[student.id] = String(num); // last line wins, reported below
    }
    setMarks(next);
    const notes: string[] = [];
    if (emptyCells.length) {
      notes.push(t("খালি নম্বরের ঘর বাদ দেওয়া হয়েছে (০ ধরা হয়নি): {list}", { list: emptyCells.join(" · ") }));
    }
    if (duplicates.length) {
      notes.push(t("একই শিক্ষার্থীর লাইন একাধিকবার এসেছে, শেষেরটি রাখা হয়েছে: {list}", { list: duplicates.join(" · ") }));
    }
    if (missed.length) notes.push(t("মেলেনি: {list}", { list: missed.join(" · ") }));
    setCsvMsg(
      seen.size > 0
        ? t("✓ {n} জনের নম্বর বসানো হয়েছে।", { n: fmtNum(seen.size, locale) })
          + (notes.length ? ` ${notes.join(" ")}` : "")
        : t("কোনো লাইন মেলেনি। ফরম্যাট: STU-1001,85 অথবা 1,85 (রোল,নম্বর) — প্রতি লাইনে একজন।")
          + (notes.length ? ` ${notes.join(" ")}` : ""),
    );
  }

  async function save() {
    if (busy) return;
    setError(""); setSuccess("");
    if (!examId || !subjectId) {
      setError(t("পরীক্ষা ও বিষয় বেছে নিন।"));
      return;
    }
    const rows: { studentId: string; marks: number }[] = [];
    for (const st of students) {
      const raw = bnToAsciiDigits((marks[st.id] ?? "").trim());
      if (!raw) continue;
      const num = Number(raw);
      if (!Number.isInteger(num) || num < 0 || num > 100) {
        setError(t("{name}-এর নম্বর ০–১০০-এর মধ্যে পূর্ণসংখ্যা হতে হবে।", { name: st.name }));
        return;
      }
      rows.push({ studentId: st.id, marks: num });
    }
    if (rows.length === 0) {
      setError(t("কমপক্ষে একজনের নম্বর দিন।"));
      return;
    }
    if (!guard.tryStart()) return;
    setBusy(true);
    try {
      const data = await api<{ saved: number }>("/api/marks", "POST",
        { examId, subjectId, rows });
      setSavedMarks((prev) => ({
        ...prev,
        ...Object.fromEntries(rows.map((r) => [r.studentId, String(r.marks)])),
      }));
      setSuccess(t("✓ {n} জনের নম্বর সংরক্ষিত হয়েছে। গ্রেড ও GPA স্বয়ংক্রিয়ভাবে হিসাব হয়েছে।", { n: fmtNum(data.saved, locale) }));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("নম্বর সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।"));
    } finally {
      guard.done();
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-4">
        <Field label={t("পরীক্ষা")} htmlFor="mk-exam">
          <select id="mk-exam" className="select" value={examId}
            onChange={(e) => setExamId(e.target.value)}>
            {exams.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        </Field>
        <Field label={t("বিষয় (আপনার দায়িত্বের)")} htmlFor="mk-subject">
          <select id="mk-subject" className="select" value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}>
            {subjects.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        </Field>
        <Field label={t("শ্রেণি")} htmlFor="mk-class">
          <select id="mk-class" className="select" value={classId}
            onChange={(e) => setClassId(e.target.value)}>
            {classes.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        </Field>
      </div>

      <p className="mb-4" aria-live="polite">
        {loadingMarks ? (
          <span className="badge badge-blue">{t("আগের সংরক্ষিত নম্বর লোড হচ্ছে…")}</span>
        ) : prefilledCount > 0 ? (
          <span className="badge badge-green">
            {t("✓ আগের সংরক্ষিত {n} জনের নম্বর দেখানো হচ্ছে — বদলে আবার সংরক্ষণ করতে পারবেন", { n: fmtNum(prefilledCount, locale) })}
          </span>
        ) : (
          <span className="badge badge-amber">
            {t("এই পরীক্ষা ও বিষয়ে এখনো নম্বর সংরক্ষিত হয়নি")}
          </span>
        )}
        {loadNote ? (
          <span className="block text-sm font-semibold mt-2" style={{ color: "#d97706" }}>
            {t(loadNote)}
          </span>
        ) : null}
      </p>

      <details className="rounded-2xl p-4 mb-5" style={{ background: "var(--chip)" }}>
        <summary className="font-bold cursor-pointer" style={{ minHeight: 44 }}>
          {t("CSV থেকে নম্বর বসান (ঐচ্ছিক)")}
        </summary>
        <p className="muted text-sm mt-2">
          {t("প্রতি লাইনে একজন:")} <code>STU-1001,85</code> {t("অথবা রোল দিয়ে")} <code>1,85</code>{t("। বাংলা সংখ্যা (যেমন ৮৫) চলবে। খালি নম্বরের ঘর বাদ যাবে, ০ ধরা হবে না। ফাইল বেছে নিলে বা লেখা বসিয়ে “CSV প্রয়োগ করুন” চাপলেই নম্বরগুলো নিচের তালিকায় বসে যাবে।")}
        </p>
        <div className="field mt-3">
          <label className="label" htmlFor="mk-csv-file">{t("CSV ফাইল (সর্বোচ্চ ১ MB)")}</label>
          <input id="mk-csv-file" className="input" type="file" accept=".csv,.txt,text/csv"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = ""; // allow re-selecting the same file
              if (!file) return;
              if (file.size > 1024 * 1024) {
                setCsvMsg(t("ফাইলটি ১ MB-এর বড় — ছোট CSV ফাইল দিন অথবা লেখা পেস্ট করুন।"));
                return;
              }
              file.text()
                .then((text) => { setCsv(text.replace(/^\uFEFF/, "")); applyCsv(text); })
                .catch(() => setCsvMsg(
                  t("ফাইলটি পড়া যায়নি। ফাইলটি আবার বেছে নিন অথবা লেখা পেস্ট করুন।")));
            }} />
        </div>
        <div className="field">
          <label className="label" htmlFor="mk-csv-text">{t("অথবা এখানে পেস্ট করুন")}</label>
          <textarea id="mk-csv-text" className="textarea" value={csv}
            placeholder={"STU-1001,85\nSTU-1002,72"}
            onChange={(e) => setCsv(e.target.value)} />
        </div>
        <button type="button" className="btn btn-sm" style={tap}
          onClick={() => applyCsv(csv)}>
          {t("CSV প্রয়োগ করুন")}
        </button>
        {csvMsg ? <p role="status" className="mt-3 font-semibold text-sm break-words">{csvMsg}</p> : null}
      </details>

      {loadingMarks ? (
        <div className="skeleton" aria-label={t("নম্বর লোড হচ্ছে")} />
      ) : students.length === 0 ? (
        <p className="muted">{t("এই শ্রেণিতে এখনো কোনো শিক্ষার্থী নেই।")}</p>
      ) : (
        <ul className="space-y-3">
          {students.map((st) => {
            const raw = bnToAsciiDigits((marks[st.id] ?? "").trim());
            const num = Number(raw);
            const valid = raw !== "" && Number.isInteger(num) && num >= 0 && num <= 100;
            const g = valid ? gradeFor(num) : null;
            const savedValue = savedMarks[st.id];
            const changed = savedValue !== undefined
              && (marks[st.id] ?? "").trim() !== savedValue;
            return (
              <li key={st.id} className="rounded-2xl p-3 sm:p-4"
                style={{ background: "var(--chip)" }}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-bold break-words">{st.name}</div>
                    <div className="muted text-sm">{t("রোল {n}", { n: fmtNum(st.rollNo, locale) })} · {st.studentCode}</div>
                    {changed ? (
                      <span className="badge badge-amber mt-1">
                        {t("বদলেছে (সংরক্ষিত: {value})", { value: savedValue ?? "" })}
                      </span>
                    ) : savedValue !== undefined ? (
                      <span className="badge badge-green mt-1">{t("সংরক্ষিত")}</span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-3">
                    {g ? (
                      <span className="badge badge-blue">
                        {g.grade} · GPA {g.gpa.toFixed(2)}
                      </span>
                    ) : null}
                    <label className="sr-only" htmlFor={`mk-${st.id}`}>
                      {t("{name}-এর নম্বর (০–১০০)", { name: st.name })}
                    </label>
                    <input id={`mk-${st.id}`} className="input" type="number"
                      inputMode="numeric" min={0} max={100} step={1}
                      style={{ width: 104 }} placeholder={t("নম্বর")}
                      value={marks[st.id] ?? ""}
                      onChange={(e) =>
                        setMarks((prev) => ({ ...prev, [st.id]: e.target.value }))} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <button type="button" className="btn btn-primary mt-5 w-full sm:w-auto"
        disabled={busy || loadingMarks || students.length === 0}
        onClick={() => void save()}>
        {busy ? t("সংরক্ষণ হচ্ছে…") : t("নম্বর সংরক্ষণ করুন")}
      </button>
      <Msg error={error} success={success} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* assignment create + feedback (teacher)                              */
/* ------------------------------------------------------------------ */

export function AssignmentForm({ classes, subjects }: {
  classes: Option[]; subjects: Option[];
}) {
  const t = useT();
  const router = useRouter();
  const guard = useSubmitGuard();
  const [title, setTitle] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [description, setDescription] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [classId, setClassId] = useState(classes[0]?.id ?? "");
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [dueAt, setDueAt] = useState("");
  const [materialName, setMaterialName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(""); setSuccess("");
    if (title.trim().length < 3 || description.trim().length < 3) {
      setError(t("শিরোনাম ও বিবরণ ঠিকভাবে লিখুন।"));
      return;
    }
    if (!classId || !subjectId) {
      setError(t("শ্রেণি ও বিষয় বেছে নিন।"));
      return;
    }
    if (!dueAt) {
      setError(t("জমা দেওয়ার শেষ সময় বেছে নিন।"));
      return;
    }
    if (!guard.tryStart()) return;
    setBusy(true);
    try {
      await api("/api/assignments", "POST", {
        title: title.trim(), titleEn: titleEn.trim(),
        description: description.trim(), descriptionEn: descriptionEn.trim(),
        classId,
        subjectId,
        dueAt: new Date(dueAt).toISOString(),
        materialName: materialName.trim() || null,
      });
      setTitle(""); setTitleEn(""); setDescription(""); setDescriptionEn(""); setDueAt(""); setMaterialName("");
      setSuccess(t("✓ অ্যাসাইনমেন্ট প্রকাশিত হয়েছে। শিক্ষার্থীরা তাদের পোর্টালে দেখতে পাবে।"));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("প্রকাশ করা যায়নি। আবার চেষ্টা করুন।"));
    } finally {
      guard.done();
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} aria-label={t("নতুন অ্যাসাইনমেন্ট")}>
      <Field label={t("শিরোনাম")} htmlFor="asg-title">
        <input id="asg-title" className="input" value={title}
          placeholder={t("যেমন: গণিত — অনুশীলনী ৮.১")}
          onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label={t("শিরোনাম (ইংরেজি)")} htmlFor="asg-title-en">
        <input id="asg-title-en" className="input" value={titleEn}
          placeholder={t("ইংরেজিতে লিখুন (ঐচ্ছিক — English মোডে দেখাবে)")}
          onChange={(e) => setTitleEn(e.target.value)} />
      </Field>
      <Field label={t("বিবরণ")} htmlFor="asg-desc">
        <textarea id="asg-desc" className="textarea" value={description}
          placeholder={t("কী করতে হবে, কীভাবে জমা দিতে হবে…")}
          onChange={(e) => setDescription(e.target.value)} />
      </Field>
      <Field label={t("বিবরণ (ইংরেজি)")} htmlFor="asg-desc-en">
        <textarea id="asg-desc-en" className="textarea" value={descriptionEn}
          placeholder={t("ইংরেজিতে লিখুন (ঐচ্ছিক — English মোডে দেখাবে)")}
          onChange={(e) => setDescriptionEn(e.target.value)} />
      </Field>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
        <Field label={t("শ্রেণি")} htmlFor="asg-class">
          <select id="asg-class" className="select" value={classId}
            onChange={(e) => setClassId(e.target.value)}>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </Field>
        <Field label={t("বিষয়")} htmlFor="asg-subject">
          <select id="asg-subject" className="select" value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </Field>
        <Field label={t("জমা দেওয়ার শেষ সময়")} htmlFor="asg-due">
          <input id="asg-due" className="input" type="datetime-local" value={dueAt}
            onChange={(e) => setDueAt(e.target.value)} />
        </Field>
        <Field label={t("সংযুক্ত ফাইলের নাম (ঐচ্ছিক)")} htmlFor="asg-material">
          <input id="asg-material" className="input" value={materialName}
            placeholder={t("যেমন: notes.pdf")}
            onChange={(e) => setMaterialName(e.target.value)} />
        </Field>
      </div>
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? t("প্রকাশ হচ্ছে…") : t("অ্যাসাইনমেন্ট প্রকাশ করুন")}
      </button>
      <Msg error={error} success={success} />
    </form>
  );
}

export function FeedbackForm({ submissionId, initialFeedback, initialFeedbackEn, initialGrade }: {
  submissionId: string;
  initialFeedback?: string | null;
  initialFeedbackEn?: string | null;
  initialGrade?: string | null;
}) {
  const t = useT();
  const router = useRouter();
  const guard = useSubmitGuard();
  const [feedback, setFeedback] = useState(initialFeedback ?? "");
  const [feedbackEn, setFeedbackEn] = useState(initialFeedbackEn ?? "");
  const [grade, setGrade] = useState(initialGrade ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(""); setSuccess("");
    if (!feedback.trim() || !grade.trim()) {
      setError(t("ফিডব্যাক ও গ্রেড দুটোই দিন।"));
      return;
    }
    if (!guard.tryStart()) return;
    setBusy(true);
    try {
      await api("/api/assignments", "POST", {
        kind: "feedback", submissionId,
        feedback: feedback.trim(), feedbackEn: feedbackEn.trim(), grade: grade.trim(),
      });
      setSuccess(t("✓ ফিডব্যাক পাঠানো হয়েছে।"));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("ফিডব্যাক পাঠানো যায়নি। আবার চেষ্টা করুন।"));
    } finally {
      guard.done();
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="mt-3"
      aria-label={t("জমার ফিডব্যাক দিন")}>
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_120px] gap-x-4">
        <Field label={t("ফিডব্যাক")} htmlFor={`fb-${submissionId}`}>
          <input id={`fb-${submissionId}`} className="input" value={feedback}
            placeholder={t("শিক্ষার্থীর জন্য মন্তব্য…")}
            onChange={(e) => setFeedback(e.target.value)} />
        </Field>
        <Field label={t("গ্রেড")} htmlFor={`fg-${submissionId}`}>
          <input id={`fg-${submissionId}`} className="input" value={grade}
            placeholder="A+ / A / B"
            onChange={(e) => setGrade(e.target.value)} />
        </Field>
      </div>
      <Field label={t("ফিডব্যাক (ইংরেজি)")} htmlFor={`fbe-${submissionId}`}>
        <input id={`fbe-${submissionId}`} className="input" value={feedbackEn}
          placeholder={t("ইংরেজিতে লিখুন (ঐচ্ছিক — English মোডে দেখাবে)")}
          onChange={(e) => setFeedbackEn(e.target.value)} />
      </Field>
      <button type="submit" className="btn btn-sm btn-primary" style={tap} disabled={busy}>
        {busy ? t("পাঠানো হচ্ছে…") : initialFeedback ? t("ফিডব্যাক হালনাগাদ করুন") : t("ফিডব্যাক দিন")}
      </button>
      <Msg error={error} success={success} />
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* admin: admissions                                                   */
/* ------------------------------------------------------------------ */

interface Credentials { email: string; temporaryPassword: string }

type WithGuardianCredentials = {
  credentials?: Credentials;
  guardianCredentials?: Credentials;
  guardian?: { credentials?: Credentials };
};
const guardianCredentialsOf = (data: WithGuardianCredentials): Credentials | null =>
  data.guardianCredentials ?? data.guardian?.credentials ?? null;

function CredentialsBox({ credentials, note, title }: {
  credentials: Credentials; note: string; title?: string;
}) {
  const t = useT();
  return (
    <div className="mt-3 rounded-2xl p-4" role="status"
      style={{ background: "rgba(16,185,129,.14)", border: "1px solid rgba(16,185,129,.4)" }}>
      <div className="font-bold break-words">{title ?? t("🔑 লগইন তথ্য — এখনই সংরক্ষণ করুন")}</div>
      <p className="text-sm mt-1">
        {t("ইমেইল:")} <strong className="break-all">{credentials.email}</strong>
        <br />
        {t("অস্থায়ী পাসওয়ার্ড:")} <strong>{credentials.temporaryPassword}</strong>
      </p>
      <p className="muted text-sm mt-1">{note}</p>
    </div>
  );
}

export function AdmissionDecision({ admissionId, status }: {
  admissionId: string; status: string;
}) {
  const t = useT();
  const router = useRouter();
  const guard = useSubmitGuard();
  const [busy, setBusy] = useState<string>("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const [guardianCredentials, setGuardianCredentials] =
    useState<Credentials | null>(null);

  async function decide(decision: "SHORTLISTED" | "APPROVED" | "REJECTED") {
    if (busy || !guard.tryStart()) return;
    setBusy(decision);
    setError(""); setSuccess("");
    try {
      const data = await api<WithGuardianCredentials>(
        "/api/admin/admissions", "POST", { admissionId, decision });
      if (data.credentials) setCredentials(data.credentials);
      const guardian = guardianCredentialsOf(data);
      if (guardian) setGuardianCredentials(guardian);
      setSuccess(
        decision === "APPROVED" ? t("✓ ভর্তি অনুমোদিত — শিক্ষার্থী ও অভিভাবকের অ্যাকাউন্ট তৈরি হয়েছে।")
        : decision === "SHORTLISTED" ? t("✓ শর্টলিস্ট করা হয়েছে।")
        : t("আবেদনটি প্রত্যাখ্যান করা হয়েছে।"),
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("সিদ্ধান্ত সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।"));
    } finally {
      guard.done();
      setBusy("");
    }
  }

  const credentialBoxes = (
    <>
      {credentials ? (
        <CredentialsBox credentials={credentials}
          title={t("🔑 শিক্ষার্থীর লগইন তথ্য — এখনই সংরক্ষণ করুন")}
          note={t("এই পাসওয়ার্ড আর দেখানো হবে না। শিক্ষার্থীকে জানিয়ে দিন — প্রথম লগইনের পর বদলে নিতে বলুন।")} />
      ) : null}
      {guardianCredentials ? (
        <CredentialsBox credentials={guardianCredentials}
          title={t("🔑 অভিভাবকের লগইন তথ্য — এখনই সংরক্ষণ করুন")}
          note={t("এই পাসওয়ার্ড আর দেখানো হবে না। অভিভাবককে জানিয়ে দিন — প্রথম লগইনের পর বদলে নিতে বলুন।")} />
      ) : null}
    </>
  );

  if (status === "APPROVED") {
    return (
      <div>
        <p className="muted text-sm mt-2">{t("এই আবেদন অনুমোদিত — শিক্ষার্থীর অ্যাকাউন্ট তৈরি আছে।")}</p>
        <Msg error={error} success={success} />
        {credentialBoxes}
      </div>
    );
  }

  if (status === "REJECTED") {
    return (
      <div className="mt-3">
        <p className="muted text-sm">
          {t("এই আবেদন প্রত্যাখ্যাত — প্রত্যাখ্যাত আবেদন অনুমোদন করা যায় না। শিক্ষার্থীকে নতুন করে আবেদন করতে বলুন।")}
        </p>
        <Msg error={error} success={success} />
        {credentialBoxes}
      </div>
    );
  }

  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        {status === "PENDING" ? (
          <button type="button" className="btn btn-sm" style={tap} disabled={Boolean(busy)}
            onClick={() => void decide("SHORTLISTED")}>
            {busy === "SHORTLISTED" ? t("হচ্ছে…") : t("শর্টলিস্ট করুন")}
          </button>
        ) : null}
        <button type="button" className="btn btn-sm btn-primary" style={tap}
          disabled={Boolean(busy)} onClick={() => void decide("APPROVED")}>
          {busy === "APPROVED" ? t("অনুমোদন হচ্ছে…") : t("ভর্তি অনুমোদন করুন")}
        </button>
        <button type="button" className="btn btn-sm btn-danger" style={tap}
          disabled={Boolean(busy)} onClick={() => void decide("REJECTED")}>
          {busy === "REJECTED" ? t("হচ্ছে…") : t("প্রত্যাখ্যান করুন")}
        </button>
      </div>
      <Msg error={error} success={success} />
      {credentialBoxes}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* admin: students / teachers / finance                                */
/* ------------------------------------------------------------------ */

export function StudentCreateForm({ classes }: { classes: Option[] }) {
  const t = useT();
  const router = useRouter();
  const guard = useSubmitGuard();
  const [form, setForm] = useState({
    name: "", nameEn: "", email: "", classId: classes[0]?.id ?? "", rollNo: "",
    guardianName: "", guardianNameEn: "", guardianPhone: "", bloodGroup: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const [guardianCredentials, setGuardianCredentials] =
    useState<Credentials | null>(null);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(""); setSuccess("");
    const rollNo = Number(form.rollNo);
    if (form.name.trim().length < 2 || !form.email.includes("@")) {
      setError(t("নাম ও সঠিক ইমেইল দিন।"));
      return;
    }
    if (!Number.isInteger(rollNo) || rollNo < 1) {
      setError(t("রোল নম্বর ঠিকভাবে দিন।"));
      return;
    }
    if (form.guardianName.trim().length < 2 || form.guardianPhone.trim().length < 6) {
      setError(t("অভিভাবকের নাম ও মোবাইল নম্বর দিন।"));
      return;
    }
    if (!guard.tryStart()) return;
    setBusy(true);
    try {
      const data = await api<WithGuardianCredentials & { credentials: Credentials }>(
        "/api/admin/students", "POST", {
          name: form.name.trim(), nameEn: form.nameEn.trim(),
          email: form.email.trim(), classId: form.classId,
          rollNo, guardianName: form.guardianName.trim(),
          guardianNameEn: form.guardianNameEn.trim(),
          guardianPhone: form.guardianPhone.trim(),
          bloodGroup: form.bloodGroup.trim() || null,
        });
      setCredentials(data.credentials);
      setGuardianCredentials(guardianCredentialsOf(data));
      setSuccess(t("✓ {name} যুক্ত হয়েছে।", { name: form.name.trim() }));
      setForm((f) => ({ ...f, name: "", nameEn: "", email: "", rollNo: "", guardianName: "", guardianNameEn: "", guardianPhone: "", bloodGroup: "" }));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("শিক্ষার্থী যুক্ত করা যায়নি। আবার চেষ্টা করুন।"));
    } finally {
      guard.done();
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} aria-label={t("নতুন শিক্ষার্থী যুক্ত করুন")}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
        <Field label={t("শিক্ষার্থীর নাম")} htmlFor="st-name">
          <input id="st-name" className="input" value={form.name} onChange={set("name")} />
        </Field>
        <Field label={t("শিক্ষার্থীর নাম (ইংরেজি)")} htmlFor="st-name-en">
          <input id="st-name-en" className="input" value={form.nameEn} onChange={set("nameEn")} />
        </Field>
        <Field label={t("লগইন ইমেইল")} htmlFor="st-email">
          <input id="st-email" className="input" type="email" value={form.email}
            placeholder="student@example.com" onChange={set("email")} />
        </Field>
        <Field label={t("শ্রেণি")} htmlFor="st-class">
          <select id="st-class" className="select" value={form.classId} onChange={set("classId")}>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </Field>
        <Field label={t("রোল নম্বর")} htmlFor="st-roll">
          <input id="st-roll" className="input" type="number" inputMode="numeric" min={1}
            value={form.rollNo} onChange={set("rollNo")} />
        </Field>
        <Field label={t("অভিভাবকের নাম")} htmlFor="st-gname">
          <input id="st-gname" className="input" value={form.guardianName} onChange={set("guardianName")} />
        </Field>
        <Field label={t("অভিভাবকের নাম (ইংরেজি)")} htmlFor="st-gname-en">
          <input id="st-gname-en" className="input" value={form.guardianNameEn} onChange={set("guardianNameEn")} />
        </Field>
        <Field label={t("অভিভাবকের মোবাইল")} htmlFor="st-gphone">
          <input id="st-gphone" className="input" inputMode="tel" value={form.guardianPhone}
            onChange={set("guardianPhone")} />
        </Field>
        <Field label={t("রক্তের গ্রুপ (ঐচ্ছিক)")} htmlFor="st-blood">
          <input id="st-blood" className="input" value={form.bloodGroup}
            placeholder={t("যেমন: B+")} onChange={set("bloodGroup")} />
        </Field>
      </div>
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? t("যুক্ত হচ্ছে…") : t("শিক্ষার্থী যুক্ত করুন")}
      </button>
      <Msg error={error} success={success} />
      {credentials ? (
        <CredentialsBox credentials={credentials}
          title={t("🔑 শিক্ষার্থীর লগইন তথ্য — এখনই সংরক্ষণ করুন")}
          note={t("এই পাসওয়ার্ড আর দেখানো হবে না। শিক্ষার্থীকে জানিয়ে দিন — প্রথম লগইনের পর বদলে নিতে বলুন।")} />
      ) : null}
      {guardianCredentials ? (
        <CredentialsBox credentials={guardianCredentials}
          title={t("🔑 অভিভাবকের লগইন তথ্য — এখনই সংরক্ষণ করুন")}
          note={t("এই পাসওয়ার্ড আর দেখানো হবে না। অভিভাবককে জানিয়ে দিন — প্রথম লগইনের পর বদলে নিতে বলুন।")} />
      ) : null}
    </form>
  );
}

export function PromoteForm({ classId, classLabelText, nextLabel, count }: {
  classId: string; classLabelText: string; nextLabel: string | null; count: number;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const guard = useSubmitGuard();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  if (!nextLabel) {
    return <p className="muted text-sm">{t("সর্বোচ্চ শ্রেণি — প্রমোশনের পরের শ্রেণি নেই।")}</p>;
  }
  if (count === 0) {
    return <p className="muted text-sm">{t("এই শ্রেণিতে শিক্ষার্থী নেই।")}</p>;
  }

  async function promote() {
    if (busy || !guard.tryStart()) return;
    setBusy(true);
    setError(""); setSuccess("");
    try {
      const data = await api<{ promoted: number; skipped?: number; to: string }>(
        "/api/admin/students", "PATCH", { classId });
      setSuccess(
        t("✓ {n} জন {to}-এ প্রমোশন পেয়েছে।", { n: fmtNum(data.promoted, locale), to: data.to })
        + (data.skipped
          ? t(" {n} জন বাদ গেছে (রোল সংঘর্ষ বা অন্য কারণে) — তালিকা দেখে নিন।", { n: fmtNum(data.skipped, locale) })
          : ""),
      );
      setConfirming(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("প্রমোশন করা যায়নি। আবার চেষ্টা করুন।"));
    } finally {
      guard.done();
      setBusy(false);
    }
  }

  return (
    <div>
      {!confirming ? (
        <button type="button" className="btn btn-sm" style={tap}
          onClick={() => setConfirming(true)}
          aria-label={t("{from}-এর {n} জনকে {to}-এ প্রমোশন দিন", { from: classLabelText, n: fmtNum(count, locale), to: nextLabel })}>
          {t("{to}-এ প্রমোশন দিন", { to: nextLabel })}
        </button>
      ) : (
        <div className="rounded-2xl p-3" style={{ background: "var(--chip)" }}>
          <p className="text-sm font-semibold">
            {t("{from}-এর {n} জন শিক্ষার্থী {to}-এ চলে যাবে। নিশ্চিত?", { from: classLabelText, n: fmtNum(count, locale), to: nextLabel })}
          </p>
          <div className="flex flex-wrap gap-2 mt-3">
            <button type="button" className="btn btn-sm" style={tap} disabled={busy}
              onClick={() => setConfirming(false)}>
              {t("না, থাক")}
            </button>
            <button type="button" className="btn btn-sm btn-primary" style={tap}
              disabled={busy} onClick={() => void promote()}>
              {busy ? t("প্রমোশন হচ্ছে…") : t("হ্যাঁ, প্রমোশন দিন")}
            </button>
          </div>
        </div>
      )}
      <Msg error={error} success={success} />
    </div>
  );
}

export function TeacherCreateForm() {
  const t = useT();
  const router = useRouter();
  const guard = useSubmitGuard();
  const [form, setForm] = useState({ name: "", nameEn: "", email: "", designation: "", designationEn: "", department: "", departmentEn: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(""); setSuccess("");
    if (form.name.trim().length < 2 || !form.email.includes("@")) {
      setError(t("নাম ও সঠিক ইমেইল দিন।"));
      return;
    }
    if (form.designation.trim().length < 2 || form.department.trim().length < 2) {
      setError(t("পদবি ও বিভাগ দিন।"));
      return;
    }
    if (!guard.tryStart()) return;
    setBusy(true);
    try {
      const data = await api<{ credentials: Credentials }>(
        "/api/admin/teachers", "POST", {
          name: form.name.trim(), nameEn: form.nameEn.trim(), email: form.email.trim(),
          designation: form.designation.trim(), designationEn: form.designationEn.trim(),
          department: form.department.trim(), departmentEn: form.departmentEn.trim(),
        });
      setCredentials(data.credentials);
      setSuccess(t("✓ {name} শিক্ষক হিসেবে যুক্ত হয়েছেন।", { name: form.name.trim() }));
      setForm({ name: "", nameEn: "", email: "", designation: "", designationEn: "", department: "", departmentEn: "" });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("শিক্ষক যুক্ত করা যায়নি। আবার চেষ্টা করুন।"));
    } finally {
      guard.done();
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} aria-label={t("নতুন শিক্ষক যুক্ত করুন")}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
        <Field label={t("শিক্ষকের নাম")} htmlFor="tc-name">
          <input id="tc-name" className="input" value={form.name} onChange={set("name")} />
        </Field>
        <Field label={t("শিক্ষকের নাম (ইংরেজি)")} htmlFor="tc-name-en">
          <input id="tc-name-en" className="input" value={form.nameEn} onChange={set("nameEn")} />
        </Field>
        <Field label={t("লগইন ইমেইল")} htmlFor="tc-email">
          <input id="tc-email" className="input" type="email" value={form.email}
            placeholder="teacher@example.com" onChange={set("email")} />
        </Field>
        <Field label={t("পদবি")} htmlFor="tc-designation">
          <input id="tc-designation" className="input" value={form.designation}
            placeholder={t("যেমন: সিনিয়র শিক্ষক")} onChange={set("designation")} />
        </Field>
        <Field label={t("পদবি (ইংরেজি)")} htmlFor="tc-designation-en">
          <input id="tc-designation-en" className="input" value={form.designationEn} onChange={set("designationEn")} />
        </Field>
        <Field label={t("বিভাগ")} htmlFor="tc-department">
          <input id="tc-department" className="input" value={form.department}
            placeholder={t("যেমন: গণিত")} onChange={set("department")} />
        </Field>
        <Field label={t("বিভাগ (ইংরেজি)")} htmlFor="tc-department-en">
          <input id="tc-department-en" className="input" value={form.departmentEn} onChange={set("departmentEn")} />
        </Field>
      </div>
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? t("যুক্ত হচ্ছে…") : t("শিক্ষক যুক্ত করুন")}
      </button>
      <Msg error={error} success={success} />
      {credentials ? (
        <CredentialsBox credentials={credentials}
          note={t("এই পাসওয়ার্ড আর দেখানো হবে না। শিক্ষককে জানিয়ে দিন — প্রথম লগইনের পর বদলে নিতে বলুন।")} />
      ) : null}
    </form>
  );
}

export function GenerateInvoicesForm({ defaultMonth, defaultYear, defaultAmount }: {
  defaultMonth: number; defaultYear: number; defaultAmount: number;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const guard = useSubmitGuard();
  const [month, setMonth] = useState(String(defaultMonth));
  const [year, setYear] = useState(String(defaultYear));
  const [amount, setAmount] = useState(String(defaultAmount));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(""); setSuccess("");
    const m = Number(month); const y = Number(year); const a = Number(amount);
    if (!Number.isInteger(m) || m < 1 || m > 12 || !Number.isInteger(y) || y < 2020 || y > 2100) {
      setError(t("মাস ও বছর ঠিকভাবে দিন।"));
      return;
    }
    if (!Number.isInteger(a) || a < 0) {
      setError(t("ফির পরিমাণ ঠিকভাবে দিন।"));
      return;
    }
    if (!guard.tryStart()) return;
    setBusy(true);
    try {
      const data = await api<{ created: number }>("/api/admin/finance", "POST",
        { month: m, year: y, amount: a });
      setSuccess(data.created > 0
        ? t("✓ {month} {year}-এর {n}টি ইনভয়েস তৈরি হয়েছে।", { month: monthName(m, locale), year: y, n: fmtNum(data.created, locale) })
        : t("{month} {year}-এর ইনভয়েস আগেই তৈরি আছে — নতুন কিছু যোগ হয়নি।", { month: monthName(m, locale), year: y }));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("ইনভয়েস তৈরি করা যায়নি। আবার চেষ্টা করুন।"));
    } finally {
      guard.done();
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} aria-label={t("মাসিক ফির ইনভয়েস তৈরি করুন")}>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-4">
        <Field label={t("মাস")} htmlFor="inv-month">
          <select id="inv-month" className="select" value={month}
            onChange={(e) => setMonth(e.target.value)}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>{monthName(m, locale)}</option>
            ))}
          </select>
        </Field>
        <Field label={t("বছর")} htmlFor="inv-year">
          <input id="inv-year" className="input" type="number" inputMode="numeric"
            value={year} onChange={(e) => setYear(e.target.value)} />
        </Field>
        <Field label={t("মাসিক ফি (৳)")} htmlFor="inv-amount">
          <input id="inv-amount" className="input" type="number" inputMode="numeric" min={0}
            value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
      </div>
      <p className="muted text-sm mb-3">
        {t("সব শিক্ষার্থীর জন্য ইনভয়েস তৈরি হবে। যার এই মাসের ইনভয়েস আগেই আছে, তারটা আবার তৈরি হবে না।")}
      </p>
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? t("তৈরি হচ্ছে…") : t("ইনভয়েস তৈরি করুন")}
      </button>
      <Msg error={error} success={success} />
    </form>
  );
}

export function VerifyOfflineButton({ invoiceId, studentName }: {
  invoiceId: string; studentName: string;
}) {
  const t = useT();
  const router = useRouter();
  const guard = useSubmitGuard();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function verify() {
    if (busy || !guard.tryStart()) return;
    setBusy(true);
    setError("");
    try {
      await api("/api/admin/finance", "PATCH", { invoiceId });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("যাচাই করা যায়নি। আবার চেষ্টা করুন।"));
    } finally {
      guard.done();
      setBusy(false);
    }
  }

  if (!confirming) {
    return (
      <button type="button" className="btn btn-sm" style={tap}
        onClick={() => setConfirming(true)}
        aria-label={t("{name}-এর অফলাইন পেমেন্ট যাচাই করুন", { name: studentName })}>
        {t("অফলাইন পেমেন্ট যাচাই")}
      </button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold">{t("নগদ/অফিসে পেয়েছেন?")}</span>
      <button type="button" className="btn btn-sm" style={tap} disabled={busy}
        onClick={() => setConfirming(false)}>
        {t("না")}
      </button>
      <button type="button" className="btn btn-sm btn-primary" style={tap}
        disabled={busy} onClick={() => void verify()}>
        {busy ? t("হচ্ছে…") : t("হ্যাঁ, পরিশোধিত করুন")}
      </button>
      {error ? <span role="alert" className="text-sm font-semibold" style={{ color: "#e11d48" }}>{t(error)}</span> : null}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* admin: teacher assignment + password reset                          */
/* ------------------------------------------------------------------ */

export function TeacherAssignForm({ teacherId, teacherName, subjects, classes,
  initialSubjectIds, initialClassIds }: {
  teacherId: string;
  teacherName: string;
  subjects: Option[];
  classes: Option[];
  initialSubjectIds: string[];
  initialClassIds: string[];
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const guard = useSubmitGuard();
  const [subjectIds, setSubjectIds] = useState<string[]>(initialSubjectIds);
  const [classIds, setClassIds] = useState<string[]>(initialClassIds);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const toggle = (
    list: string[], setList: (next: string[]) => void, id: string,
  ) => setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (busy || !guard.tryStart()) return;
    setBusy(true);
    setError(""); setSuccess("");
    try {
      await api("/api/admin/teachers", "PATCH",
        { teacherId, subjectIds, classIds });
      setSuccess(
        t("✓ {name}-এর বরাদ্দ সংরক্ষিত হয়েছে — {subjects}টি বিষয়, {classes}টি শ্রেণি।", { name: teacherName, subjects: fmtNum(subjectIds.length, locale), classes: fmtNum(classIds.length, locale) }),
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("বরাদ্দ সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।"));
    } finally {
      guard.done();
      setBusy(false);
    }
  }

  const checkboxGroup = (
    legend: string, options: Option[], selected: string[],
    setSelected: (next: string[]) => void,
  ) => (
    <fieldset className="min-w-0">
      <legend className="label">{legend}</legend>
      {options.length === 0 ? (
        <p className="muted text-sm">{t("কোনো অপশন নেই — CMS-এর “শিক্ষাবিষয়ক কাঠামো” থেকে আগে তৈরি করুন।")}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {options.map((o) => {
            const checked = selected.includes(o.id);
            return (
              <label key={o.id} className={`chip ${checked ? "active" : ""}`}
                style={{ ...tap, cursor: "pointer" }}>
                <input type="checkbox" className="w-4 h-4" checked={checked}
                  onChange={() => toggle(selected, setSelected, o.id)}
                  aria-label={`${teacherName} — ${o.label}`} />
                <span className="break-words">{o.label}</span>
              </label>
            );
          })}
        </div>
      )}
    </fieldset>
  );

  return (
    <form onSubmit={(e) => void save(e)}
      aria-label={t("{name}-এর শ্রেণি ও বিষয় বরাদ্দ", { name: teacherName })}>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-start">
        {checkboxGroup(t("বিষয় বেছে নিন"), subjects, subjectIds, setSubjectIds)}
        {checkboxGroup(t("শ্রেণি বেছে নিন"), classes, classIds, setClassIds)}
      </div>
      <button type="submit" className="btn btn-primary btn-sm mt-4" style={tap}
        disabled={busy}>
        {busy ? t("সংরক্ষণ হচ্ছে…") : t("বরাদ্দ সংরক্ষণ করুন")}
      </button>
      <Msg error={error} success={success} />
    </form>
  );
}

/** Two-step confirm, then shows the one-time temporary password once. */
export function ResetPasswordButton({ userId, name }: {
  userId: string; name: string;
}) {
  const t = useT();
  const guard = useSubmitGuard();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tempPassword, setTempPassword] = useState("");
  const [email, setEmail] = useState("");

  async function reset() {
    if (busy || !guard.tryStart()) return;
    setBusy(true);
    setError("");
    try {
      const data = await api<{
        temporaryPassword?: string; tempPassword?: string; password?: string;
        email?: string; credentials?: Credentials;
      }>("/api/admin/users/reset-password", "POST", { userId });
      const temp = data.temporaryPassword ?? data.tempPassword
        ?? data.password ?? data.credentials?.temporaryPassword ?? "";
      if (!temp) throw new Error(t("অস্থায়ী পাসওয়ার্ড পাওয়া যায়নি। আবার চেষ্টা করুন।"));
      setTempPassword(temp);
      setEmail(data.email ?? data.credentials?.email ?? "");
      setConfirming(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("পাসওয়ার্ড রিসেট করা যায়নি। আবার চেষ্টা করুন।"));
    } finally {
      guard.done();
      setBusy(false);
    }
  }

  if (tempPassword) {
    return (
      <div className="rounded-2xl p-3 text-sm" role="status"
        style={{ background: "rgba(16,185,129,.14)", border: "1px solid rgba(16,185,129,.4)" }}>
        <div className="font-bold break-words">{t("🔑 {name}-এর নতুন অস্থায়ী পাসওয়ার্ড", { name })}</div>
        {email ? <div className="break-all">{t("ইমেইল:")} <strong>{email}</strong></div> : null}
        <div>{t("অস্থায়ী পাসওয়ার্ড:")} <strong>{tempPassword}</strong></div>
        <p className="muted mt-1">
          {t("এখনই জানিয়ে দিন — এই পাসওয়ার্ড আর দেখানো হবে না। লগইনের পর তাঁকে নতুন পাসওয়ার্ড সেট করতে হবে।")}
        </p>
      </div>
    );
  }
  if (!confirming) {
    return (
      <span className="inline-flex flex-col items-start gap-1">
        <button type="button" className="btn btn-sm" style={tap}
          onClick={() => setConfirming(true)}
          aria-label={t("{name}-এর পাসওয়ার্ড রিসেট করুন", { name })}>
          {t("পাসওয়ার্ড রিসেট")}
        </button>
        {error ? (
          <span role="alert" className="text-sm font-semibold" style={{ color: "#e11d48" }}>
            {t(error)}
          </span>
        ) : null}
      </span>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold break-words">
        {t("{name}-এর পুরোনো পাসওয়ার্ড বাতিল হয়ে নতুন অস্থায়ী পাসওয়ার্ড তৈরি হবে। নিশ্চিত?", { name })}
      </span>
      <button type="button" className="btn btn-sm" style={tap} disabled={busy}
        onClick={() => setConfirming(false)}>
        {t("না, থাক")}
      </button>
      <button type="button" className="btn btn-sm btn-danger" style={tap}
        disabled={busy} onClick={() => void reset()}>
        {busy ? t("রিসেট হচ্ছে…") : t("হ্যাঁ, রিসেট করুন")}
      </button>
      {error ? (
        <span role="alert" className="text-sm font-semibold" style={{ color: "#e11d48" }}>
          {t(error)}
        </span>
      ) : null}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* admin: CMS                                                          */
/* ------------------------------------------------------------------ */

const noticeCategories = [
  { id: "GENERAL", label: "সাধারণ" },
  { id: "EXAM", label: "পরীক্ষা" },
  { id: "HOLIDAY", label: "ছুটি" },
  { id: "ADMISSION", label: "ভর্তি" },
  { id: "EVENT", label: "ইভেন্ট" },
] as const;

function CmsDeleteButton({ kind, id, title, what }: {
  kind: "notice" | "gallery" | "event";
  id: string;
  title: string;
  what: string;
}) {
  const t = useT();
  const router = useRouter();
  const guard = useSubmitGuard();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    if (busy || !guard.tryStart()) return;
    setBusy(true);
    setError("");
    try {
      await api("/api/admin/cms", "DELETE", { kind, id });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("মুছে ফেলা যায়নি। আবার চেষ্টা করুন।"));
    } finally {
      guard.done();
      setBusy(false);
    }
  }

  if (!confirming) {
    return (
      <button type="button" className="btn btn-sm btn-danger" style={tap}
        onClick={() => setConfirming(true)} aria-label={t("“{title}” {what} মুছুন", { title, what })}>
        {t("মুছুন")}
      </button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold">{t("নিশ্চিত মুছবেন?")}</span>
      <button type="button" className="btn btn-sm" style={tap} disabled={busy}
        onClick={() => setConfirming(false)}>
        {t("না")}
      </button>
      <button type="button" className="btn btn-sm btn-danger" style={tap}
        disabled={busy} onClick={() => void remove()}>
        {busy ? t("মুছছে…") : t("হ্যাঁ, মুছুন")}
      </button>
      {error ? <span role="alert" className="text-sm font-semibold" style={{ color: "#e11d48" }}>{t(error)}</span> : null}
    </span>
  );
}

export function CmsForms({ settings, notices, gallery, events, academics }: {
  settings: SiteSettings;
  notices: Notice[];
  gallery: GalleryItem[];
  events: SchoolEvent[];
  academics?: { classes: Option[]; subjects: Option[]; exams: Option[] };
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const guard = useSubmitGuard();
  const [site, setSite] = useState({
    schoolName: settings.schoolName,
    tagline: settings.tagline,
    address: settings.address,
    phone: settings.phone,
    email: settings.email,
    principalName: settings.principalName,
    principalMessage: settings.principalMessage,
    statsStudents: String(settings.statsStudents),
    statsTeachers: String(settings.statsTeachers),
    statsPassRate: String(settings.statsPassRate),
    heroTitle: settings.heroTitle,
    heroSubtitle: settings.heroSubtitle,
    tickerText: settings.tickerText,
    taglineEn: settings.taglineEn,
    addressEn: settings.addressEn,
    principalNameEn: settings.principalNameEn,
    principalMessageEn: settings.principalMessageEn,
    heroTitleEn: settings.heroTitleEn,
    heroSubtitleEn: settings.heroSubtitleEn,
    tickerTextEn: settings.tickerTextEn,
    monthlyFeeDefault: String(settings.monthlyFeeDefault),
    admissionOpen: settings.admissionOpen,
  });
  const [notice, setNotice] = useState({ title: "", titleEn: "", body: "", bodyEn: "", category: "GENERAL", pinned: false });
  const [gal, setGal] = useState({ title: "", titleEn: "", album: "", albumEn: "", imageUrl: "" });
  const [evt, setEvt] = useState({ title: "", titleEn: "", description: "", descriptionEn: "", startsAt: "", location: "", locationEn: "" });
  const [newClass, setNewClass] = useState({ name: "", nameEn: "", section: "", level: "", room: "" });
  const [newSubject, setNewSubject] = useState({ name: "", nameEn: "", code: "", classLevel: "" });
  const [newExam, setNewExam] = useState({ name: "", nameEn: "", term: "", termEn: "", year: String(new Date().getFullYear()) });
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function run(key: string, fn: () => Promise<void>, okMsg: string) {
    if (busy || !guard.tryStart()) return;
    setBusy(key);
    setError(""); setSuccess("");
    try {
      await fn();
      setSuccess(okMsg);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।"));
    } finally {
      guard.done();
      setBusy("");
    }
  }

  const siteField = (k: keyof typeof site) => ({
    value: String(site[k]),
    onChange: (e: { target: { value: string } }) =>
      setSite((s) => ({ ...s, [k]: e.target.value })),
  });

  return (
    <div className="space-y-8">
      <Msg error={error} success={success} />

      {/* site settings */}
      <section aria-labelledby="cms-settings">
        <h2 id="cms-settings" className="text-xl font-bold mb-3">{t("প্রতিষ্ঠানের তথ্য ও সেটিংস")}</h2>
        <form onSubmit={(e) => {
          e.preventDefault();
          const fee = Number(site.monthlyFeeDefault);
          const statsStudents = Number(site.statsStudents);
          const statsTeachers = Number(site.statsTeachers);
          const statsPassRate = Number(site.statsPassRate);
          if (!Number.isInteger(fee) || fee < 0) {
            setError(t("মাসিক ফি ঠিকভাবে দিন।"));
            return;
          }
          if (!Number.isInteger(statsStudents) || statsStudents < 0
            || !Number.isInteger(statsTeachers) || statsTeachers < 0
            || !Number.isInteger(statsPassRate)
            || statsPassRate < 0 || statsPassRate > 100) {
            setError(t("পরিসংখ্যানের সংখ্যাগুলো ঠিকভাবে দিন (পাসের হার ০–১০০)।"));
            return;
          }
          void run("settings", () => api("/api/admin/cms", "POST", {
            kind: "settings",
            schoolName: site.schoolName.trim(),
            tagline: site.tagline.trim(),
            address: site.address.trim(),
            phone: site.phone.trim(),
            email: site.email.trim(),
            principalName: site.principalName.trim(),
            principalMessage: site.principalMessage.trim(),
            statsStudents,
            statsTeachers,
            statsPassRate,
            heroTitle: site.heroTitle.trim(),
            heroSubtitle: site.heroSubtitle.trim(),
            tickerText: site.tickerText.trim(),
            taglineEn: site.taglineEn.trim(),
            addressEn: site.addressEn.trim(),
            principalNameEn: site.principalNameEn.trim(),
            principalMessageEn: site.principalMessageEn.trim(),
            heroTitleEn: site.heroTitleEn.trim(),
            heroSubtitleEn: site.heroSubtitleEn.trim(),
            tickerTextEn: site.tickerTextEn.trim(),
            monthlyFeeDefault: fee,
            admissionOpen: site.admissionOpen,
          }), t("✓ সেটিংস সংরক্ষিত হয়েছে — ওয়েবসাইটে এখনই দেখা যাবে।"));
        }}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <Field label={t("প্রতিষ্ঠানের নাম")} htmlFor="cms-name">
              <input id="cms-name" className="input" {...siteField("schoolName")} />
            </Field>
            <Field label={t("ট্যাগলাইন")} htmlFor="cms-tagline">
              <input id="cms-tagline" className="input" {...siteField("tagline")} />
            </Field>
            <Field label={t("ঠিকানা")} htmlFor="cms-address">
              <input id="cms-address" className="input" {...siteField("address")} />
            </Field>
            <Field label={t("ফোন")} htmlFor="cms-phone">
              <input id="cms-phone" className="input" inputMode="tel" {...siteField("phone")} />
            </Field>
            <Field label={t("ইমেইল")} htmlFor="cms-email">
              <input id="cms-email" className="input" type="email" {...siteField("email")} />
            </Field>
            <Field label={t("অধ্যক্ষের নাম")} htmlFor="cms-principal">
              <input id="cms-principal" className="input" {...siteField("principalName")} />
            </Field>
            <Field label={t("হোমপেজের প্রধান শিরোনাম")} htmlFor="cms-hero-title">
              <input id="cms-hero-title" className="input" {...siteField("heroTitle")} />
            </Field>
            <Field label={t("ডিফল্ট মাসিক ফি (৳)")} htmlFor="cms-fee">
              <input id="cms-fee" className="input" type="number" inputMode="numeric" min={0}
                {...siteField("monthlyFeeDefault")} />
            </Field>
          </div>
          <Field label={t("অধ্যক্ষের বার্তা (হোমপেজে দেখানো হয়)")} htmlFor="cms-principal-msg">
            <textarea id="cms-principal-msg" className="textarea"
              {...siteField("principalMessage")} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-4">
            <Field label={t("মোট শিক্ষার্থী (পরিসংখ্যান)")} htmlFor="cms-stats-students">
              <input id="cms-stats-students" className="input" type="number"
                inputMode="numeric" min={0} {...siteField("statsStudents")} />
            </Field>
            <Field label={t("মোট শিক্ষক (পরিসংখ্যান)")} htmlFor="cms-stats-teachers">
              <input id="cms-stats-teachers" className="input" type="number"
                inputMode="numeric" min={0} {...siteField("statsTeachers")} />
            </Field>
            <Field label={t("পাসের হার % (পরিসংখ্যান)")} htmlFor="cms-stats-pass">
              <input id="cms-stats-pass" className="input" type="number"
                inputMode="numeric" min={0} max={100} {...siteField("statsPassRate")} />
            </Field>
          </div>
          <Field label={t("হোমপেজের উপ-শিরোনাম")} htmlFor="cms-hero-sub">
            <textarea id="cms-hero-sub" className="textarea" {...siteField("heroSubtitle")} />
          </Field>
          <Field label={t("টিকার বার্তা (উপরে চলমান লেখা)")} htmlFor="cms-ticker">
            <textarea id="cms-ticker" className="textarea" {...siteField("tickerText")} />
          </Field>
          <h3 className="text-base font-bold mt-6 mb-1">{t("English সংস্করণ (English মোডে দেখানো হয়)")}</h3>
          <p className="muted text-sm mb-3">{t("খালি রাখলে English মোডেও বাংলা লেখাটাই দেখানো হবে।")}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <Field label={t("ট্যাগলাইন (English)")} htmlFor="cms-tagline-en">
              <input id="cms-tagline-en" className="input" {...siteField("taglineEn")} />
            </Field>
            <Field label={t("ঠিকানা (English)")} htmlFor="cms-address-en">
              <input id="cms-address-en" className="input" {...siteField("addressEn")} />
            </Field>
            <Field label={t("অধ্যক্ষের নাম (English)")} htmlFor="cms-principal-en">
              <input id="cms-principal-en" className="input" {...siteField("principalNameEn")} />
            </Field>
            <Field label={t("হোমপেজের প্রধান শিরোনাম (English)")} htmlFor="cms-hero-title-en">
              <input id="cms-hero-title-en" className="input" {...siteField("heroTitleEn")} />
            </Field>
          </div>
          <Field label={t("অধ্যক্ষের বার্তা (English)")} htmlFor="cms-principal-msg-en">
            <textarea id="cms-principal-msg-en" className="textarea"
              {...siteField("principalMessageEn")} />
          </Field>
          <Field label={t("হোমপেজের উপ-শিরোনাম (English)")} htmlFor="cms-hero-sub-en">
            <textarea id="cms-hero-sub-en" className="textarea" {...siteField("heroSubtitleEn")} />
          </Field>
          <Field label={t("টিকার বার্তা (English)")} htmlFor="cms-ticker-en">
            <textarea id="cms-ticker-en" className="textarea" {...siteField("tickerTextEn")} />
          </Field>
          <label className="flex items-center gap-3 font-semibold mb-4" style={tap}>
            <input type="checkbox" className="w-5 h-5" checked={site.admissionOpen}
              onChange={(e) => setSite((s) => ({ ...s, admissionOpen: e.target.checked }))} />
            {t("অনলাইন ভর্তি চালু আছে")}
          </label>
          <button type="submit" className="btn btn-primary" disabled={Boolean(busy)}>
            {busy === "settings" ? t("সংরক্ষণ হচ্ছে…") : t("সেটিংস সংরক্ষণ করুন")}
          </button>
        </form>
      </section>

      {/* notices */}
      <section aria-labelledby="cms-notice">
        <h2 id="cms-notice" className="text-xl font-bold mb-3">{t("নোটিস")}</h2>
        <form onSubmit={(e) => {
          e.preventDefault();
          if (notice.title.trim().length < 3 || notice.body.trim().length < 5) {
            setError(t("নোটিসের শিরোনাম ও বিবরণ ঠিকভাবে লিখুন।"));
            return;
          }
          void run("notice", async () => {
            await api("/api/admin/cms", "POST", {
              kind: "notice", title: notice.title.trim(), titleEn: notice.titleEn.trim(),
              body: notice.body.trim(), bodyEn: notice.bodyEn.trim(),
              category: notice.category, pinned: notice.pinned,
            });
            setNotice({ title: "", titleEn: "", body: "", bodyEn: "", category: "GENERAL", pinned: false });
          }, t("✓ নোটিস প্রকাশিত হয়েছে।"));
        }}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <Field label={t("শিরোনাম")} htmlFor="ntc-title">
              <input id="ntc-title" className="input" value={notice.title}
                onChange={(e) => setNotice((n) => ({ ...n, title: e.target.value }))} />
            </Field>
            <Field label={t("বিভাগ")} htmlFor="ntc-category">
              <select id="ntc-category" className="select" value={notice.category}
                onChange={(e) => setNotice((n) => ({ ...n, category: e.target.value }))}>
                {noticeCategories.map((c) => (
                  <option key={c.id} value={c.id}>{t(c.label)}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label={t("নোটিসের শিরোনাম (ইংরেজি)")} htmlFor="ntc-title-en">
            <input id="ntc-title-en" className="input" value={notice.titleEn}
              placeholder={t("ইংরেজিতে লিখুন (ঐচ্ছিক — English মোডে দেখাবে)")}
              onChange={(e) => setNotice((n) => ({ ...n, titleEn: e.target.value }))} />
          </Field>
          <Field label={t("বিবরণ")} htmlFor="ntc-body">
            <textarea id="ntc-body" className="textarea" value={notice.body}
              onChange={(e) => setNotice((n) => ({ ...n, body: e.target.value }))} />
          </Field>
          <Field label={t("নোটিসের বিবরণ (ইংরেজি)")} htmlFor="ntc-body-en">
            <textarea id="ntc-body-en" className="textarea" value={notice.bodyEn}
              placeholder={t("ইংরেজিতে লিখুন (ঐচ্ছিক — English মোডে দেখাবে)")}
              onChange={(e) => setNotice((n) => ({ ...n, bodyEn: e.target.value }))} />
          </Field>
          <label className="flex items-center gap-3 font-semibold mb-4" style={tap}>
            <input type="checkbox" className="w-5 h-5" checked={notice.pinned}
              onChange={(e) => setNotice((n) => ({ ...n, pinned: e.target.checked }))} />
            {t("উপরে পিন করে রাখুন")}
          </label>
          <button type="submit" className="btn btn-primary" disabled={Boolean(busy)}>
            {busy === "notice" ? t("প্রকাশ হচ্ছে…") : t("নোটিস প্রকাশ করুন")}
          </button>
        </form>

        {notices.length > 0 ? (
          <ul className="space-y-3 mt-5">
            {notices.map((n) => (
              <li key={n.id} className="rounded-2xl p-4" style={{ background: "var(--chip)" }}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-bold break-words">
                      {n.pinned ? "📌 " : ""}{locField(locale, n, "title")}
                    </div>
                    <div className="muted text-sm">
                      {t(noticeCategories.find((c) => c.id === n.category)?.label ?? n.category)}
                      {" · "}
                      {new Date(n.publishedAt).toLocaleDateString(locale === "en" ? "en-GB" : "bn-BD")}
                    </div>
                    <p className="text-sm mt-1 break-words">{locField(locale, n, "body")}</p>
                  </div>
                  <CmsDeleteButton kind="notice" id={n.id} title={locField(locale, n, "title")} what={t("নোটিস")} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted mt-4">{t("এখনো কোনো নোটিস নেই।")}</p>
        )}
      </section>

      {/* gallery */}
      <section aria-labelledby="cms-gallery">
        <h2 id="cms-gallery" className="text-xl font-bold mb-3">{t("গ্যালারি")}</h2>
        <form onSubmit={(e) => {
          e.preventDefault();
          if (gal.title.trim().length < 2 || gal.album.trim().length < 2 || !gal.imageUrl.trim()) {
            setError(t("ছবির শিরোনাম, অ্যালবাম ও ছবির লিংক দিন।"));
            return;
          }
          void run("gallery", async () => {
            await api("/api/admin/cms", "POST", {
              kind: "gallery", title: gal.title.trim(), titleEn: gal.titleEn.trim(),
              album: gal.album.trim(), albumEn: gal.albumEn.trim(), imageUrl: gal.imageUrl.trim(),
            });
            setGal({ title: "", titleEn: "", album: "", albumEn: "", imageUrl: "" });
          }, t("✓ গ্যালারিতে ছবি যুক্ত হয়েছে।"));
        }}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <Field label={t("ছবির শিরোনাম")} htmlFor="gal-title">
              <input id="gal-title" className="input" value={gal.title}
                onChange={(e) => setGal((g) => ({ ...g, title: e.target.value }))} />
            </Field>
            <Field label={t("অ্যালবাম")} htmlFor="gal-album">
              <input id="gal-album" className="input" value={gal.album}
                placeholder={t("যেমন: বার্ষিক ক্রীড়া")}
                onChange={(e) => setGal((g) => ({ ...g, album: e.target.value }))} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <Field label={t("ছবির শিরোনাম (ইংরেজি)")} htmlFor="gal-title-en">
              <input id="gal-title-en" className="input" value={gal.titleEn}
                onChange={(e) => setGal((g) => ({ ...g, titleEn: e.target.value }))} />
            </Field>
            <Field label={t("অ্যালবাম (ইংরেজি)")} htmlFor="gal-album-en">
              <input id="gal-album-en" className="input" value={gal.albumEn}
                onChange={(e) => setGal((g) => ({ ...g, albumEn: e.target.value }))} />
            </Field>
          </div>
          <Field label={t("ছবির লিংক (URL)")} htmlFor="gal-url">
            <input id="gal-url" className="input" inputMode="url" value={gal.imageUrl}
              placeholder="https://…"
              onChange={(e) => setGal((g) => ({ ...g, imageUrl: e.target.value }))} />
          </Field>
          <button type="submit" className="btn btn-primary" disabled={Boolean(busy)}>
            {busy === "gallery" ? t("যুক্ত হচ্ছে…") : t("ছবি যুক্ত করুন")}
          </button>
        </form>
        {gallery.length > 0 ? (
          <ul className="mt-4 space-y-3 text-sm">
            {gallery.map((g) => (
              <li key={g.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl p-3"
                style={{ background: "var(--chip)" }}>
                <span className="min-w-0">
                  <span className="font-semibold break-words">{locField(locale, g, "title")}</span>
                  <span className="muted block break-words">{locField(locale, g, "album")}</span>
                </span>
                <CmsDeleteButton kind="gallery" id={g.id} title={locField(locale, g, "title")} what={t("ছবি")} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted mt-4">{t("গ্যালারিতে এখনো ছবি নেই।")}</p>
        )}
      </section>

      {/* events */}
      <section aria-labelledby="cms-event">
        <h2 id="cms-event" className="text-xl font-bold mb-3">{t("ইভেন্ট")}</h2>
        <form onSubmit={(e) => {
          e.preventDefault();
          if (evt.title.trim().length < 2 || evt.description.trim().length < 2
            || !evt.startsAt || evt.location.trim().length < 2) {
            setError(t("ইভেন্টের সব তথ্য ঠিকভাবে দিন।"));
            return;
          }
          void run("event", async () => {
            await api("/api/admin/cms", "POST", {
              kind: "event", title: evt.title.trim(), titleEn: evt.titleEn.trim(),
              description: evt.description.trim(), descriptionEn: evt.descriptionEn.trim(),
              startsAt: new Date(evt.startsAt).toISOString(),
              location: evt.location.trim(), locationEn: evt.locationEn.trim(),
            });
            setEvt({ title: "", titleEn: "", description: "", descriptionEn: "", startsAt: "", location: "", locationEn: "" });
          }, t("✓ ইভেন্ট যুক্ত হয়েছে।"));
        }}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <Field label={t("ইভেন্টের নাম")} htmlFor="evt-title">
              <input id="evt-title" className="input" value={evt.title}
                onChange={(e) => setEvt((v) => ({ ...v, title: e.target.value }))} />
            </Field>
            <Field label={t("স্থান")} htmlFor="evt-location">
              <input id="evt-location" className="input" value={evt.location}
                onChange={(e) => setEvt((v) => ({ ...v, location: e.target.value }))} />
            </Field>
            <Field label={t("কবে ও কখন")} htmlFor="evt-starts">
              <input id="evt-starts" className="input" type="datetime-local" value={evt.startsAt}
                onChange={(e) => setEvt((v) => ({ ...v, startsAt: e.target.value }))} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <Field label={t("ইভেন্টের শিরোনাম (ইংরেজি)")} htmlFor="evt-title-en">
              <input id="evt-title-en" className="input" value={evt.titleEn}
                onChange={(e) => setEvt((v) => ({ ...v, titleEn: e.target.value }))} />
            </Field>
            <Field label={t("স্থান (ইংরেজি)")} htmlFor="evt-location-en">
              <input id="evt-location-en" className="input" value={evt.locationEn}
                onChange={(e) => setEvt((v) => ({ ...v, locationEn: e.target.value }))} />
            </Field>
          </div>
          <Field label={t("বিবরণ")} htmlFor="evt-desc">
            <textarea id="evt-desc" className="textarea" value={evt.description}
              onChange={(e) => setEvt((v) => ({ ...v, description: e.target.value }))} />
          </Field>
          <Field label={t("ইভেন্টের বিবরণ (ইংরেজি)")} htmlFor="evt-desc-en">
            <textarea id="evt-desc-en" className="textarea" value={evt.descriptionEn}
              onChange={(e) => setEvt((v) => ({ ...v, descriptionEn: e.target.value }))} />
          </Field>
          <button type="submit" className="btn btn-primary" disabled={Boolean(busy)}>
            {busy === "event" ? t("যুক্ত হচ্ছে…") : t("ইভেন্ট যুক্ত করুন")}
          </button>
        </form>
        {events.length > 0 ? (
          <ul className="mt-4 space-y-3 text-sm">
            {events.map((ev) => (
              <li key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl p-3"
                style={{ background: "var(--chip)" }}>
                <span className="min-w-0">
                  <span className="font-semibold break-words">{locField(locale, ev, "title")}</span>
                  <span className="muted block break-words">
                    {new Date(ev.startsAt).toLocaleString(locale === "en" ? "en-GB" : "bn-BD")} · {locField(locale, ev, "location")}
                  </span>
                </span>
                <CmsDeleteButton kind="event" id={ev.id} title={locField(locale, ev, "title")} what={t("ইভেন্ট")} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted mt-4">{t("এখনো কোনো ইভেন্ট নেই।")}</p>
        )}
      </section>

      {/* academics: classes / subjects / exams */}
      {academics ? (
        <section aria-labelledby="cms-academics">
          <h2 id="cms-academics" className="text-xl font-bold mb-3">
            {t("শিক্ষাবিষয়ক কাঠামো (শ্রেণি / বিষয় / পরীক্ষা)")}
          </h2>
          <p className="muted text-sm mb-4">
            {t("নতুন শ্রেণি, বিষয় বা পরীক্ষা তৈরি করুন। তৈরি হলে শিক্ষক বরাদ্দ, উপস্থিতি ও নম্বর দেওয়ার জায়গায় সেগুলো দেখা যাবে।")}
          </p>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 items-start">
            <form onSubmit={(e) => {
              e.preventDefault();
              const level = Number(newClass.level);
              if (newClass.name.trim().length < 2 || newClass.section.trim().length < 1
                || !Number.isInteger(level) || level < 1 || level > 12) {
                setError(t("শ্রেণির নাম, শাখা ও স্তর (১–১২) ঠিকভাবে দিন।"));
                return;
              }
              void run("academics-class", async () => {
                await api("/api/admin/academics", "POST", {
                  kind: "class", name: newClass.name.trim(), nameEn: newClass.nameEn.trim(),
                  section: newClass.section.trim(), level,
                  room: newClass.room.trim() || null,
                });
                setNewClass({ name: "", nameEn: "", section: "", level: "", room: "" });
              }, t("✓ নতুন শ্রেণি তৈরি হয়েছে।"));
            }} aria-label={t("নতুন শ্রেণি তৈরি করুন")}>
              <div className="font-bold mb-2">{t("নতুন শ্রেণি")}</div>
              <Field label={t("শ্রেণির নাম")} htmlFor="acd-class-name">
                <input id="acd-class-name" className="input" value={newClass.name}
                  placeholder={t("যেমন: ষষ্ঠ শ্রেণি")}
                  onChange={(e) => setNewClass((v) => ({ ...v, name: e.target.value }))} />
              </Field>
              <Field label={t("শ্রেণির নাম (ইংরেজি)")} htmlFor="acd-class-name-en">
                <input id="acd-class-name-en" className="input" value={newClass.nameEn}
                  onChange={(e) => setNewClass((v) => ({ ...v, nameEn: e.target.value }))} />
              </Field>
              <Field label={t("শাখা")} htmlFor="acd-class-section">
                <input id="acd-class-section" className="input" value={newClass.section}
                  placeholder={t("যেমন: ক")}
                  onChange={(e) => setNewClass((v) => ({ ...v, section: e.target.value }))} />
              </Field>
              <Field label={t("স্তর (১–১২)")} htmlFor="acd-class-level">
                <input id="acd-class-level" className="input" type="number"
                  inputMode="numeric" min={1} max={12} value={newClass.level}
                  onChange={(e) => setNewClass((v) => ({ ...v, level: e.target.value }))} />
              </Field>
              <Field label={t("কক্ষ নম্বর (ঐচ্ছিক)")} htmlFor="acd-class-room">
                <input id="acd-class-room" className="input" value={newClass.room}
                  onChange={(e) => setNewClass((v) => ({ ...v, room: e.target.value }))} />
              </Field>
              <button type="submit" className="btn btn-primary btn-sm" style={tap}
                disabled={Boolean(busy)}>
                {busy === "academics-class" ? t("তৈরি হচ্ছে…") : t("শ্রেণি তৈরি করুন")}
              </button>
              <div className="flex flex-wrap gap-1.5 mt-3">
                {academics.classes.map((c) => (
                  <span key={c.id} className="badge badge-blue break-words">{c.label}</span>
                ))}
              </div>
            </form>

            <form onSubmit={(e) => {
              e.preventDefault();
              const classLevel = Number(newSubject.classLevel);
              if (newSubject.name.trim().length < 2 || newSubject.code.trim().length < 1
                || !Number.isInteger(classLevel) || classLevel < 1 || classLevel > 12) {
                setError(t("বিষয়ের নাম, কোড ও শ্রেণি-স্তর (১–১২) ঠিকভাবে দিন।"));
                return;
              }
              void run("academics-subject", async () => {
                await api("/api/admin/academics", "POST", {
                  kind: "subject", name: newSubject.name.trim(), nameEn: newSubject.nameEn.trim(),
                  code: newSubject.code.trim(), classLevel,
                });
                setNewSubject({ name: "", nameEn: "", code: "", classLevel: "" });
              }, t("✓ নতুন বিষয় তৈরি হয়েছে।"));
            }} aria-label={t("নতুন বিষয় তৈরি করুন")}>
              <div className="font-bold mb-2">{t("নতুন বিষয়")}</div>
              <Field label={t("বিষয়ের নাম")} htmlFor="acd-subject-name">
                <input id="acd-subject-name" className="input" value={newSubject.name}
                  placeholder={t("যেমন: গণিত")}
                  onChange={(e) => setNewSubject((v) => ({ ...v, name: e.target.value }))} />
              </Field>
              <Field label={t("বিষয়ের নাম (ইংরেজি)")} htmlFor="acd-subject-name-en">
                <input id="acd-subject-name-en" className="input" value={newSubject.nameEn}
                  onChange={(e) => setNewSubject((v) => ({ ...v, nameEn: e.target.value }))} />
              </Field>
              <Field label={t("বিষয় কোড")} htmlFor="acd-subject-code">
                <input id="acd-subject-code" className="input" value={newSubject.code}
                  placeholder={t("যেমন: MATH-6")}
                  onChange={(e) => setNewSubject((v) => ({ ...v, code: e.target.value }))} />
              </Field>
              <Field label={t("শ্রেণি-স্তর (১–১২)")} htmlFor="acd-subject-level">
                <input id="acd-subject-level" className="input" type="number"
                  inputMode="numeric" min={1} max={12} value={newSubject.classLevel}
                  onChange={(e) => setNewSubject((v) => ({ ...v, classLevel: e.target.value }))} />
              </Field>
              <button type="submit" className="btn btn-primary btn-sm" style={tap}
                disabled={Boolean(busy)}>
                {busy === "academics-subject" ? t("তৈরি হচ্ছে…") : t("বিষয় তৈরি করুন")}
              </button>
              <div className="flex flex-wrap gap-1.5 mt-3">
                {academics.subjects.map((sub) => (
                  <span key={sub.id} className="badge badge-blue break-words">{sub.label}</span>
                ))}
              </div>
            </form>

            <form onSubmit={(e) => {
              e.preventDefault();
              const year = Number(newExam.year);
              if (newExam.name.trim().length < 2 || newExam.term.trim().length < 1
                || !Number.isInteger(year) || year < 2020 || year > 2100) {
                setError(t("পরীক্ষার নাম, টার্ম ও বছর ঠিকভাবে দিন।"));
                return;
              }
              void run("academics-exam", async () => {
                await api("/api/admin/academics", "POST", {
                  kind: "exam", name: newExam.name.trim(), nameEn: newExam.nameEn.trim(),
                  term: newExam.term.trim(), termEn: newExam.termEn.trim(), year,
                });
                setNewExam({ name: "", nameEn: "", term: "", termEn: "", year: String(new Date().getFullYear()) });
              }, t("✓ নতুন পরীক্ষা তৈরি হয়েছে।"));
            }} aria-label={t("নতুন পরীক্ষা তৈরি করুন")}>
              <div className="font-bold mb-2">{t("নতুন পরীক্ষা")}</div>
              <Field label={t("পরীক্ষার নাম")} htmlFor="acd-exam-name">
                <input id="acd-exam-name" className="input" value={newExam.name}
                  placeholder={t("যেমন: অর্ধবার্ষিক পরীক্ষা")}
                  onChange={(e) => setNewExam((v) => ({ ...v, name: e.target.value }))} />
              </Field>
              <Field label={t("পরীক্ষার নাম (ইংরেজি)")} htmlFor="acd-exam-name-en">
                <input id="acd-exam-name-en" className="input" value={newExam.nameEn}
                  onChange={(e) => setNewExam((v) => ({ ...v, nameEn: e.target.value }))} />
              </Field>
              <Field label={t("টার্ম")} htmlFor="acd-exam-term">
                <input id="acd-exam-term" className="input" value={newExam.term}
                  placeholder={t("যেমন: প্রথম টার্ম")}
                  onChange={(e) => setNewExam((v) => ({ ...v, term: e.target.value }))} />
              </Field>
              <Field label={t("টার্ম (ইংরেজি)")} htmlFor="acd-exam-term-en">
                <input id="acd-exam-term-en" className="input" value={newExam.termEn}
                  onChange={(e) => setNewExam((v) => ({ ...v, termEn: e.target.value }))} />
              </Field>
              <Field label={t("বছর")} htmlFor="acd-exam-year">
                <input id="acd-exam-year" className="input" type="number"
                  inputMode="numeric" min={2020} max={2100} value={newExam.year}
                  onChange={(e) => setNewExam((v) => ({ ...v, year: e.target.value }))} />
              </Field>
              <button type="submit" className="btn btn-primary btn-sm" style={tap}
                disabled={Boolean(busy)}>
                {busy === "academics-exam" ? t("তৈরি হচ্ছে…") : t("পরীক্ষা তৈরি করুন")}
              </button>
              <div className="flex flex-wrap gap-1.5 mt-3">
                {academics.exams.map((x) => (
                  <span key={x.id} className="badge badge-blue break-words">{x.label}</span>
                ))}
              </div>
            </form>
          </div>
        </section>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* admin: audit / messages / approvals                                 */
/* ------------------------------------------------------------------ */

export function BackupExportButton() {
  const t = useT();
  const guard = useSubmitGuard();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function download() {
    if (busy || !guard.tryStart()) return;
    setBusy(true);
    setError(""); setSuccess("");
    try {
      const data = await api<{ backup: unknown }>("/api/admin/audit?export=1", "GET");
      const blob = new Blob([JSON.stringify(data.backup, null, 2)],
        { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `campusmark-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setSuccess(t("✓ ডেটা এক্সপোর্ট ফাইল ডাউনলোড হয়েছে। নিরাপদ জায়গায় রাখুন।"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("ডেটা এক্সপোর্ট করা যায়নি। আবার চেষ্টা করুন।"));
    } finally {
      guard.done();
      setBusy(false);
    }
  }

  return (
    <div>
      <button type="button" className="btn btn-primary" disabled={busy}
        onClick={() => void download()}>
        {busy ? t("এক্সপোর্ট তৈরি হচ্ছে…") : t("⬇ ডেটা এক্সপোর্ট (JSON)")}
      </button>
      <Msg error={error} success={success} />
    </div>
  );
}

export function MessageReadButton({ id, isRead }: { id: string; isRead: boolean }) {
  const t = useT();
  const router = useRouter();
  const guard = useSubmitGuard();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (isRead) return <span className="badge badge-green">{t("পড়া হয়েছে")}</span>;

  async function mark() {
    if (busy || !guard.tryStart()) return;
    setBusy(true);
    setError("");
    try {
      await api("/api/admin/messages", "PATCH", { id });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("হালনাগাদ করা যায়নি।"));
    } finally {
      guard.done();
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="badge badge-amber">{t("নতুন")}</span>
      <button type="button" className="btn btn-sm" style={tap} disabled={busy}
        onClick={() => void mark()}>
        {busy ? t("হচ্ছে…") : t("পড়া হিসেবে চিহ্নিত করুন")}
      </button>
      {error ? <span role="alert" className="text-sm font-semibold" style={{ color: "#e11d48" }}>{t(error)}</span> : null}
    </span>
  );
}

export function ApprovalDecision({ kind, id }: { kind: "leave" | "profile"; id: string }) {
  const t = useT();
  const router = useRouter();
  const guard = useSubmitGuard();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function decide(status: "APPROVED" | "REJECTED") {
    if (busy || !guard.tryStart()) return;
    setBusy(status);
    setError("");
    try {
      await api("/api/admin/approvals", "POST", { kind, id, status });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("সিদ্ধান্ত সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।"));
    } finally {
      guard.done();
      setBusy("");
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" className="btn btn-sm btn-primary" style={tap}
        disabled={Boolean(busy)} onClick={() => void decide("APPROVED")}>
        {busy === "APPROVED" ? t("হচ্ছে…") : t("অনুমোদন করুন")}
      </button>
      <button type="button" className="btn btn-sm btn-danger" style={tap}
        disabled={Boolean(busy)} onClick={() => void decide("REJECTED")}>
        {busy === "REJECTED" ? t("হচ্ছে…") : t("প্রত্যাখ্যান করুন")}
      </button>
      {error ? <span role="alert" className="text-sm font-semibold" style={{ color: "#e11d48" }}>{t(error)}</span> : null}
    </span>
  );
}

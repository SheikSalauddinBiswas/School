"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { PrintButton } from "@/components/print-button";
import { Badge, monogram, statusBadge } from "@/components/ui";
import { useLocale, useT } from "@/components/locale";
import { bnDate, initials, num, taka } from "@/lib/format";
import { loc, locField } from "@/lib/loc";

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

type ApiResult<T> = { ok: true; data: T } | { ok: false; message: string };

async function apiPost<T>(url: string, payload: unknown): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    return { ok: false, message: "সংযোগে সমস্যা হচ্ছে। ইন্টারনেট পরীক্ষা করে আবার চেষ্টা করুন।" };
  }
  const json = (await response.json().catch(() => null)) as
    | { ok: true; data: T }
    | { ok: false; error?: { message?: string } }
    | null;
  if (!json) {
    return { ok: false, message: "সার্ভার থেকে উত্তর পাওয়া যায়নি। একটু পরে আবার চেষ্টা করুন।" };
  }
  if (!json.ok) {
    return {
      ok: false,
      message: json.error?.message ?? "কিছু একটা ঠিকমতো হয়নি। তথ্যগুলো দেখে আবার চেষ্টা করুন।",
    };
  }
  return { ok: true, data: json.data };
}

const emailOk = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
const phoneOk = (value: string) => /^[+0-9][0-9\s-]{5,19}$/.test(value.trim());

function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        {t(label)}
      </label>
      {children}
      {hint && !error ? <p className="muted mt-1 text-sm">{t(hint)}</p> : null}
      {error ? (
        <p className="field-error" id={`${id}-error`} role="alert">
          {t(error)}
        </p>
      ) : null}
    </div>
  );
}

function ErrorAlert({ message }: { message: string }) {
  const t = useT();
  return (
    <div
      role="alert"
      className="alert-error mb-4 rounded-2xl px-4 py-3 font-semibold"
    >
      {t(message)}
    </div>
  );
}

function SuccessAlert({ message }: { message: string }) {
  const t = useT();
  return (
    <div
      role="status"
      className="alert-success mb-4 rounded-2xl px-4 py-3 font-semibold"
    >
      {t(message)}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Admission form (6 steps)                                            */
/* ------------------------------------------------------------------ */

const ADMISSION_FEE = 500;
const STEP_LABELS = [
  "শিক্ষার্থীর তথ্য",
  "অভিভাবক",
  "পূর্বের ফলাফল",
  "ছবি",
  "পেমেন্ট",
  "যাচাই ও জমা",
] as const;

type PaymentMethod = "bkash" | "nagad" | "card";

interface AdmissionFields {
  applicantName: string;
  classApplied: string;
  dateOfBirth: string;
  email: string;
  guardianName: string;
  guardianPhone: string;
  previousSchool: string;
  previousResult: string;
  photoName: string;
  paymentMethod: PaymentMethod;
}

interface AdmissionSuccess {
  trackingId: string;
  applicantName: string;
  applicantNameEn?: string;
  classApplied: string;
  classAppliedEn?: string;
  guardianName: string;
  guardianNameEn?: string;
  guardianPhone: string;
  status: string;
  paymentStatus: string;
  simulatedPayment: boolean;
}

export function AdmissionForm({
  schoolName,
  admissionOpen,
  classOptions,
}: {
  schoolName: string;
  admissionOpen: boolean;
  classOptions: string[];
}) {
  const t = useT();
  const locale = useLocale();
  const [step, setStep] = useState(0);
  const [fields, setFields] = useState<AdmissionFields>({
    applicantName: "",
    classApplied: classOptions[0] ?? "",
    dateOfBirth: "",
    email: "",
    guardianName: "",
    guardianPhone: "",
    previousSchool: "",
    previousResult: "",
    photoName: "",
    paymentMethod: "bkash",
  });
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [success, setSuccess] = useState<AdmissionSuccess | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const firstStepRender = useRef(true);

  // Move focus to the new step heading on step change (not first render).
  useEffect(() => {
    if (firstStepRender.current) {
      firstStepRender.current = false;
      return;
    }
    formRef.current
      ?.querySelector<HTMLElement>("[data-step-heading]")
      ?.focus({ preventScroll: false });
  }, [step]);

  if (!admissionOpen) {
    return (
      <div className="card p-6 text-center sm:p-8">
        <Badge tone="amber">{t("ভর্তি বন্ধ")}</Badge>
        <h2 className="mt-3 text-2xl font-bold">{t("এই মুহূর্তে অনলাইন ভর্তি বন্ধ আছে")}</h2>
        <p className="muted mx-auto mt-2 max-w-xl">
          {t("নতুন ভর্তি বিজ্ঞপ্তি প্রকাশিত হলে এখান থেকে আবেদন করা যাবে। সর্বশেষ তথ্যের জন্য নোটিস বোর্ড দেখুন অথবা অফিসে যোগাযোগ করুন।")}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link href="/notices" className="btn btn-primary">
            {t("নোটিস দেখুন")}
          </Link>
          <Link href="/contact" className="btn">
            {t("যোগাযোগ করুন")}
          </Link>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="view-in">
        <SuccessAlert message={t("আবেদন সফলভাবে জমা হয়েছে। ট্র্যাকিং আইডিটি যত্ন করে রাখুন।")} />
        <section
          aria-label={t("ভর্তি আবেদনের সারসংক্ষেপ")}
          className="print-exact overflow-hidden rounded-[24px] text-white shadow-[var(--shadow)]"
          style={{ background: "linear-gradient(135deg,#0B1120,#1e2a52 55%,#0e3a4d)" }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3 p-6 pb-0">
            <div>
              <div className="text-lg font-bold" style={{ fontFamily: "var(--font-en)" }}>
                {schoolName}
              </div>
              <div className="text-sm opacity-80">{t("ভর্তি আবেদন — Admit Card Summary")}</div>
            </div>
            <span
              aria-hidden="true"
              className="grid place-items-center rounded-2xl font-bold"
              style={{ width: 52, height: 52, background: "var(--grad)", fontFamily: "var(--font-en)" }}
            >
              {monogram(schoolName)}
            </span>
          </div>
          <dl className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide opacity-70">{t("ট্র্যাকিং আইডি")}</dt>
              <dd className="mt-1 text-2xl font-bold" style={{ fontFamily: "var(--font-en)" }}>
                {success.trackingId}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide opacity-70">{t("আবেদনের অবস্থা")}</dt>
              <dd className="mt-1">{statusBadge(success.status, locale)}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide opacity-70">{t("শিক্ষার্থী")}</dt>
              <dd className="mt-1 font-bold">{locField(locale, success, "applicantName")}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide opacity-70">{t("আবেদনকৃত শ্রেণি")}</dt>
              <dd className="mt-1 font-bold">{locField(locale, success, "classApplied")}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide opacity-70">{t("অভিভাবক")}</dt>
              <dd className="mt-1 font-bold">{locField(locale, success, "guardianName")}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide opacity-70">{t("অভিভাবকের ফোন")}</dt>
              <dd className="mt-1 font-bold">{loc(locale, success.guardianPhone)}</dd>
            </div>
          </dl>
          <p className="px-6 pb-6 text-sm opacity-85">
            {t("আবেদন ফি")} {taka(ADMISSION_FEE, locale)} {t("— পেমেন্ট অবস্থা:")}{" "}
            {success.paymentStatus === "PAID" ? t("পরিশোধিত") : success.paymentStatus}
            {success.simulatedPayment ? t(" (সিমুলেটেড পেমেন্ট — প্রকৃত টাকা কাটা হয়নি)") : ""}{t("। আবেদনের অবস্থা জানতে ট্র্যাকিং আইডি ও অভিভাবকের ফোন নম্বর লাগবে।")}
          </p>
        </section>
        <div className="no-print mt-5 flex flex-wrap gap-3">
          <PrintButton label={t("সারসংক্ষেপ প্রিন্ট / PDF")} />
          <Link href="/admission/track" className="btn btn-primary">
            {t("আবেদন ট্র্যাক করুন")}
          </Link>
          <Link href="/" className="btn">
            {t("হোমে ফিরুন")}
          </Link>
        </div>
      </div>
    );
  }

  const set = <K extends keyof AdmissionFields>(key: K, value: AdmissionFields[K]) => {
    setFields((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: "" }));
  };

  const validateStep = (current: number): boolean => {
    const next: Record<string, string> = {};
    if (current === 0) {
      if (fields.applicantName.trim().length < 2) next.applicantName = t("শিক্ষার্থীর পুরো নাম লিখুন।");
      if (!fields.classApplied) next.classApplied = t("আবেদনকৃত শ্রেণি বাছাই করুন।");
      if (!fields.dateOfBirth) next.dateOfBirth = t("জন্মতারিখ দিন।");
      else if (new Date(fields.dateOfBirth).getTime() >= Date.now())
        next.dateOfBirth = t("জন্মতারিখ অতীতের হতে হবে।");
      if (!emailOk(fields.email)) next.email = t("সঠিক ইমেইল ঠিকানা লিখুন।");
    }
    if (current === 1) {
      if (fields.guardianName.trim().length < 2) next.guardianName = t("অভিভাবকের পুরো নাম লিখুন।");
      if (!phoneOk(fields.guardianPhone))
        next.guardianPhone = t("সঠিক মোবাইল নম্বর লিখুন (যেমন 01XXXXXXXXX)।");
    }
    if (current === 2) {
      if (fields.previousSchool.trim().length > 150)
        next.previousSchool = t("প্রতিষ্ঠানের নাম ১৫০ অক্ষরের মধ্যে রাখুন।");
      if (fields.previousResult.trim().length > 60)
        next.previousResult = t("ফলাফল সংক্ষেপে লিখুন (যেমন GPA 5.00)।");
    }
    if (current === 5 && !confirmed) {
      next.confirmed = t("তথ্যগুলো সঠিক — এই ঘরে টিক দিয়ে নিশ্চিত করুন।");
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const goNext = () => {
    setFormError("");
    if (validateStep(step)) setStep((s) => Math.min(s + 1, STEP_LABELS.length - 1));
  };
  const goBack = () => {
    setFormError("");
    setStep((s) => Math.max(s - 1, 0));
  };

  const onPhoto = (file: File | null) => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    if (!file) {
      set("photoName", "");
      setPhotoPreview(null);
      return;
    }
    set("photoName", file.name);
    setPhotoPreview(file.type.startsWith("image/") ? URL.createObjectURL(file) : null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || submitting.current) return;
    if (step < STEP_LABELS.length - 1) {
      goNext();
      return;
    }
    for (let i = 0; i < STEP_LABELS.length; i++) {
      if (!validateStep(i)) {
        setStep(i);
        setFormError(t("কিছু তথ্য বাকি বা ভুল আছে — চিহ্নিত ঘরগুলো ঠিক করুন।"));
        return;
      }
    }
    submitting.current = true;
    setBusy(true);
    setFormError("");
    const result = await apiPost<{
      admission: {
        trackingId: string;
        applicantName: string;
        classApplied: string;
        guardianName: string;
        guardianPhone: string;
        status: string;
        paymentStatus: string;
      };
      simulatedPayment: boolean;
    }>("/api/admissions", {
      applicantName: fields.applicantName.trim(),
      classApplied: fields.classApplied,
      guardianName: fields.guardianName.trim(),
      guardianPhone: fields.guardianPhone.trim(),
      email: fields.email.trim(),
      dateOfBirth: fields.dateOfBirth || null,
      previousSchool: fields.previousSchool.trim() || null,
      previousResult: fields.previousResult.trim() || null,
      photoName: fields.photoName || null,
      paymentMethod: fields.paymentMethod,
    });
    setBusy(false);
    submitting.current = false;
    if (!result.ok) {
      setFormError(result.message);
      return;
    }
    setSuccess({ ...result.data.admission, simulatedPayment: result.data.simulatedPayment });
  };

  const paymentOptions: { value: PaymentMethod; label: string; hint: string }[] = [
    { value: "bkash", label: t("বিকাশ (bKash)"), hint: t("মোবাইল ব্যাংকিং") },
    { value: "nagad", label: t("নগদ (Nagad)"), hint: t("মোবাইল ব্যাংকিং") },
    { value: "card", label: t("কার্ড (Card)"), hint: t("ডেবিট / ক্রেডিট কার্ড") },
  ];

  const reviewRows: [string, string][] = [
    [t("শিক্ষার্থীর নাম"), fields.applicantName || "—"],
    [t("আবেদনকৃত শ্রেণি"), fields.classApplied || "—"],
    [t("জন্মতারিখ"), fields.dateOfBirth ? bnDate(fields.dateOfBirth, locale) : "—"],
    [t("ইমেইল"), fields.email || "—"],
    [t("অভিভাবক"), fields.guardianName || "—"],
    [t("অভিভাবকের ফোন"), fields.guardianPhone || "—"],
    [t("পূর্বের প্রতিষ্ঠান"), fields.previousSchool || "—"],
    [t("পূর্বের ফলাফল"), fields.previousResult || "—"],
    [t("ছবির ফাইল"), fields.photoName || t("দেওয়া হয়নি")],
    [
      t("পেমেন্ট মাধ্যম"),
      t("{method} — {fee} (সিমুলেটেড)", {
        method: paymentOptions.find((o) => o.value === fields.paymentMethod)?.label ?? "",
        fee: taka(ADMISSION_FEE, locale),
      }),
    ],
  ];

  return (
    <form ref={formRef} onSubmit={submit} noValidate aria-label={t("অনলাইন ভর্তি আবেদন ফর্ম")}>
      <ol className="mb-5 flex flex-nowrap gap-2 overflow-x-auto pb-2" aria-label={t("আবেদনের ধাপ")}>
        {STEP_LABELS.map((label, i) => (
          <li key={label} className="shrink-0">
            <button
              type="button"
              disabled={i > step}
              onClick={() => i < step && setStep(i)}
              aria-current={i === step ? "step" : undefined}
              className={`chip ${i === step ? "active" : ""}`}
              style={{ minHeight: 44 }}
            >
              {num(i + 1, locale)}. {t(label)}
            </button>
          </li>
        ))}
      </ol>
      <div
        className="mb-6 h-2.5 overflow-hidden rounded-full"
        style={{ background: "var(--chip)" }}
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={STEP_LABELS.length}
        aria-valuenow={step + 1}
        aria-label={t("ধাপ {step} / {total}: {label}", { step: num(step + 1, locale), total: num(STEP_LABELS.length, locale), label: t(STEP_LABELS[step]) })}
      >
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${((step + 1) / STEP_LABELS.length) * 100}%`, background: "var(--grad)" }}
        />
      </div>

      {formError ? <ErrorAlert message={formError} /> : null}

      {step === 0 ? (
        <fieldset>
          <legend className="mb-4 text-xl font-bold" tabIndex={-1} data-step-heading>{t("শিক্ষার্থীর তথ্য")}</legend>
          <Field id="adm-name" label={t("শিক্ষার্থীর পুরো নাম *")} error={errors.applicantName}>
            <input
              id="adm-name"
              className="input"
              value={fields.applicantName}
              onChange={(e) => set("applicantName", e.target.value)}
              placeholder={t("যেমন: সাবরিনা ইয়াসমিন")}
              autoComplete="name"
              aria-invalid={Boolean(errors.applicantName)}
              aria-describedby={errors.applicantName ? "adm-name-error" : undefined}
            />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field id="adm-class" label={t("আবেদনকৃত শ্রেণি *")} error={errors.classApplied}>
              <select
                id="adm-class"
                className="select"
                value={fields.classApplied}
                onChange={(e) => set("classApplied", e.target.value)}
                aria-invalid={Boolean(errors.classApplied)}
              >
                {classOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="adm-dob" label={t("জন্মতারিখ *")} error={errors.dateOfBirth}>
              <input
                id="adm-dob"
                type="date"
                className="input"
                value={fields.dateOfBirth}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(e) => set("dateOfBirth", e.target.value)}
                aria-invalid={Boolean(errors.dateOfBirth)}
              />
            </Field>
          </div>
          <Field
            id="adm-email"
            label={t("ইমেইল ঠিকানা *")}
            error={errors.email}
            hint={t("আবেদন সংক্রান্ত বার্তা এই ইমেইলে পাঠানো হবে।")}
          >
            <input
              id="adm-email"
              type="email"
              className="input"
              value={fields.email}
              onChange={(e) => set("email", e.target.value)}
              placeholder="guardian@example.com"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
            />
          </Field>
        </fieldset>
      ) : null}

      {step === 1 ? (
        <fieldset>
          <legend className="mb-4 text-xl font-bold" tabIndex={-1} data-step-heading>{t("অভিভাবকের তথ্য")}</legend>
          <Field id="adm-guardian" label={t("অভিভাবকের পুরো নাম *")} error={errors.guardianName}>
            <input
              id="adm-guardian"
              className="input"
              value={fields.guardianName}
              onChange={(e) => set("guardianName", e.target.value)}
              placeholder={t("যেমন: মো. সেলিম উদ্দিন")}
              autoComplete="name"
              aria-invalid={Boolean(errors.guardianName)}
            />
          </Field>
          <Field
            id="adm-phone"
            label={t("অভিভাবকের মোবাইল নম্বর *")}
            error={errors.guardianPhone}
            hint={t("আবেদন ট্র্যাক করতে এই নম্বরটিই লাগবে — সচল নম্বর দিন।")}
          >
            <input
              id="adm-phone"
              type="tel"
              inputMode="tel"
              className="input"
              value={fields.guardianPhone}
              onChange={(e) => set("guardianPhone", e.target.value)}
              placeholder="01XXXXXXXXX"
              autoComplete="tel"
              aria-invalid={Boolean(errors.guardianPhone)}
            />
          </Field>
        </fieldset>
      ) : null}

      {step === 2 ? (
        <fieldset>
          <legend className="mb-4 text-xl font-bold" tabIndex={-1} data-step-heading>{t("পূর্বের প্রতিষ্ঠান ও ফলাফল")}</legend>
          <Field
            id="adm-prev-school"
            label={t("পূর্বের প্রতিষ্ঠানের নাম")}
            error={errors.previousSchool}
            hint={t("প্রথমবার ভর্তি হলে ফাঁকা রাখা যাবে।")}
          >
            <input
              id="adm-prev-school"
              className="input"
              value={fields.previousSchool}
              onChange={(e) => set("previousSchool", e.target.value)}
              placeholder={t("যেমন: চট্টগ্রাম সরকারি উচ্চ বিদ্যালয়")}
            />
          </Field>
          <Field
            id="adm-prev-result"
            label={t("সর্বশেষ পরীক্ষার ফলাফল")}
            error={errors.previousResult}
            hint={t("যেমন GPA 5.00 বা A+ — না থাকলে ফাঁকা রাখুন।")}
          >
            <input
              id="adm-prev-result"
              className="input"
              value={fields.previousResult}
              onChange={(e) => set("previousResult", e.target.value)}
              placeholder="GPA 5.00"
            />
          </Field>
        </fieldset>
      ) : null}

      {step === 3 ? (
        <fieldset>
          <legend className="mb-4 text-xl font-bold" tabIndex={-1} data-step-heading>{t("শিক্ষার্থীর ছবি")}</legend>
          <Field
            id="adm-photo"
            label={t("পাসপোর্ট সাইজ ছবি বাছাই করুন")}
            hint={t("ডেমো সংস্করণে শুধু ফাইলের নামটি সংরক্ষিত হয়, ছবিটি আপলোড হয় না। মূল ছবি ভর্তি নিশ্চিতের সময় অফিসে জমা দিতে হবে।")}
          >
            <input
              id="adm-photo"
              type="file"
              accept="image/*"
              className="input"
              onChange={(e) => onPhoto(e.target.files?.[0] ?? null)}
            />
          </Field>
          {fields.photoName ? (
            <div className="flex items-center gap-4">
              {photoPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={photoPreview}
                  alt={t("বাছাই করা ছবির প্রিভিউ")}
                  className="h-20 w-20 rounded-2xl object-cover"
                />
              ) : null}
              <div>
                <p className="font-bold">{fields.photoName}</p>
                <button type="button" className="btn btn-sm mt-2" onClick={() => onPhoto(null)}>
                  {t("ছবি সরান")}
                </button>
              </div>
            </div>
          ) : (
            <p className="muted">{t("ছবি এখন না দিলেও আবেদন জমা দেওয়া যাবে।")}</p>
          )}
        </fieldset>
      ) : null}

      {step === 4 ? (
        <fieldset>
          <legend className="mb-2 text-xl font-bold" tabIndex={-1} data-step-heading>{t("আবেদন ফি পরিশোধ")}</legend>
          <p className="muted mb-4">
            {t("আবেদন ফি")} <strong>{taka(ADMISSION_FEE, locale)}</strong>{t("। এটি সিমুলেটেড পেমেন্ট — ডেমোতে প্রকৃত টাকা কাটা হয় না, মাধ্যম বাছাই করে এগিয়ে যান।")}
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" role="radiogroup" aria-label={t("পেমেন্ট মাধ্যম")}>
            {paymentOptions.map((option) => {
              const active = fields.paymentMethod === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => set("paymentMethod", option.value)}
                  className="card p-4 text-left"
                  style={
                    active
                      ? { outline: "3px solid #4f46e5", outlineOffset: 2, minHeight: 44 }
                      : { minHeight: 44 }
                  }
                >
                  <span className="block font-bold">{option.label}</span>
                  <span className="muted block text-sm">{option.hint}</span>
                  <span className="mt-2 block">
                    <Badge tone="amber">{t("সিমুলেটেড")}</Badge>
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      {step === 5 ? (
        <fieldset>
          <legend className="mb-4 text-xl font-bold" tabIndex={-1} data-step-heading>{t("তথ্য যাচাই করে জমা দিন")}</legend>
          <dl className="overflow-hidden rounded-2xl border" style={{ borderColor: "var(--border)" }}>
            {reviewRows.map(([label, value], i) => (
              <div
                key={label}
                className="grid grid-cols-[130px_minmax(0,1fr)] gap-3 px-4 py-3 sm:grid-cols-[200px_minmax(0,1fr)]"
                style={{ background: i % 2 ? "var(--chip)" : "transparent" }}
              >
                <dt className="muted font-semibold">{label}</dt>
                <dd className="min-w-0 break-words font-bold">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="field mt-5">
            <label className="flex cursor-pointer items-start gap-3 font-semibold" htmlFor="adm-confirm">
              <input
                id="adm-confirm"
                type="checkbox"
                className="mt-1 h-5 w-5 shrink-0"
                checked={confirmed}
                onChange={(e) => {
                  setConfirmed(e.target.checked);
                  setErrors((prev) => ({ ...prev, confirmed: "" }));
                }}
              />
              <span>{t("উপরের তথ্যগুলো সঠিক এবং আবেদন জমা দিতে সম্মত আছি।")}</span>
            </label>
            {errors.confirmed ? (
              <p className="field-error" role="alert">
                {t(errors.confirmed)}
              </p>
            ) : null}
          </div>
        </fieldset>
      ) : null}

      <div className="mt-7 flex flex-wrap gap-3">
        {step > 0 ? (
          <button type="button" className="btn" onClick={goBack} disabled={busy}>
            {t("← আগের ধাপ")}
          </button>
        ) : null}
        {step < STEP_LABELS.length - 1 ? (
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {t("পরের ধাপ →")}
          </button>
        ) : (
          <button type="submit" className="btn btn-primary" disabled={busy} aria-busy={busy}>
            {busy ? t("জমা হচ্ছে…") : t("আবেদন জমা দিন")}
          </button>
        )}
        <Link href="/admission/track" className="btn">
          {t("আগের আবেদন ট্র্যাক করুন")}
        </Link>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Admission tracking                                                  */
/* ------------------------------------------------------------------ */

interface TrackResult {
  trackingId: string;
  applicantName: string;
  classApplied: string;
  status: string;
  paymentStatus: string;
  createdAt: string;
}

export function TrackForm() {
  const t = useT();
  const locale = useLocale();
  const [trackingId, setTrackingId] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TrackResult | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const next: Record<string, string> = {};
    if (trackingId.trim().length < 4) next.trackingId = t("ট্র্যাকিং আইডি লিখুন (যেমন ADM-2026-8K2P)।");
    if (!phoneOk(guardianPhone)) next.guardianPhone = t("আবেদনের সময় দেওয়া অভিভাবকের ফোন নম্বর লিখুন।");
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    setFormError("");
    setResult(null);
    const response = await apiPost<{ admission: TrackResult }>("/api/admissions/track", {
      trackingId: trackingId.trim().toUpperCase(),
      guardianPhone: guardianPhone.trim(),
    });
    setBusy(false);
    if (!response.ok) {
      setFormError(response.message);
      return;
    }
    setResult(response.data.admission);
  };

  return (
    <div>
      <form onSubmit={submit} noValidate aria-label={t("ভর্তি আবেদন ট্র্যাক ফর্ম")}>
        {formError ? <ErrorAlert message={formError} /> : null}
        <Field id="track-id" label={t("ট্র্যাকিং আইডি *")} error={errors.trackingId}>
          <input
            id="track-id"
            className="input"
            value={trackingId}
            onChange={(e) => setTrackingId(e.target.value)}
            placeholder="ADM-2026-XXXX"
            autoComplete="off"
            style={{ fontFamily: "var(--font-en)" }}
            aria-invalid={Boolean(errors.trackingId)}
          />
        </Field>
        <Field
          id="track-phone"
          label={t("অভিভাবকের ফোন নম্বর *")}
          error={errors.guardianPhone}
          hint={t("নিরাপত্তার জন্য আবেদনের সময় দেওয়া নম্বরটিই দিতে হবে।")}
        >
          <input
            id="track-phone"
            type="tel"
            inputMode="tel"
            className="input"
            value={guardianPhone}
            onChange={(e) => setGuardianPhone(e.target.value)}
            placeholder="01XXXXXXXXX"
            autoComplete="tel"
            aria-invalid={Boolean(errors.guardianPhone)}
          />
        </Field>
        <button type="submit" className="btn btn-primary" disabled={busy} aria-busy={busy}>
          {busy ? t("খোঁজা হচ্ছে…") : t("আবেদনের অবস্থা দেখুন")}
        </button>
      </form>

      {result ? (
        <section aria-label={t("আবেদনের অবস্থা")} className="card view-in mt-6 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="muted text-sm font-semibold">{t("ট্র্যাকিং আইডি")}</div>
              <div className="text-xl font-bold" style={{ fontFamily: "var(--font-en)" }}>
                {result.trackingId}
              </div>
            </div>
            {statusBadge(result.status, locale)}
          </div>
          <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt className="muted text-sm font-semibold">{t("শিক্ষার্থী")}</dt>
              <dd className="font-bold">{result.applicantName}</dd>
            </div>
            <div>
              <dt className="muted text-sm font-semibold">{t("আবেদনকৃত শ্রেণি")}</dt>
              <dd className="font-bold">{result.classApplied}</dd>
            </div>
            <div>
              <dt className="muted text-sm font-semibold">{t("জমার তারিখ")}</dt>
              <dd className="font-bold">{bnDate(result.createdAt, locale)}</dd>
            </div>
            <div>
              <dt className="muted text-sm font-semibold">{t("আবেদন ফি")}</dt>
              <dd className="font-bold">
                {result.paymentStatus === "PAID" ? t("পরিশোধিত (সিমুলেটেড)") : result.paymentStatus}
              </dd>
            </div>
          </dl>
          <p className="muted mt-5 text-sm">
            {result.status === "APPROVED"
              ? t("অভিনন্দন! ভর্তি নিশ্চিত করতে প্রয়োজনীয় কাগজপত্র নিয়ে অফিসে যোগাযোগ করুন।")
              : result.status === "REJECTED"
                ? t("দুঃখিত, এই আবেদনটি গৃহীত হয়নি। বিস্তারিত জানতে অফিসে যোগাযোগ করুন।")
                : result.status === "SHORTLISTED"
                  ? t("আবেদনটি শর্টলিস্ট হয়েছে। পরবর্তী ধাপের জন্য SMS/ইমেইলের অপেক্ষা করুন।")
                  : t("আবেদনটি যাচাইয়ের অপেক্ষায় আছে। সিদ্ধান্ত হলে জানানো হবে।")}
          </p>
        </section>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Contact form                                                        */
/* ------------------------------------------------------------------ */

export function ContactForm() {
  const t = useT();
  const [fields, setFields] = useState({ name: "", email: "", phone: "", subject: "", body: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const set = (key: keyof typeof fields, value: string) => {
    setFields((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: "" }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const next: Record<string, string> = {};
    if (fields.name.trim().length < 2) next.name = t("আপনার নাম লিখুন।");
    if (!emailOk(fields.email)) next.email = t("সঠিক ইমেইল ঠিকানা লিখুন।");
    if (fields.phone.trim() && !phoneOk(fields.phone)) next.phone = t("সঠিক ফোন নম্বর লিখুন।");
    if (fields.subject.trim().length < 2) next.subject = t("বার্তার বিষয় লিখুন।");
    if (fields.body.trim().length < 5) next.body = t("বার্তাটি একটু বিস্তারিত লিখুন।");
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    setFormError("");
    const result = await apiPost<{ message: { id: string } }>("/api/contact", {
      name: fields.name.trim(),
      email: fields.email.trim(),
      phone: fields.phone.trim() || null,
      subject: fields.subject.trim(),
      body: fields.body.trim(),
    });
    setBusy(false);
    if (!result.ok) {
      setFormError(result.message);
      return;
    }
    setSent(true);
  };

  if (sent) {
    return (
      <div className="text-center">
        <SuccessAlert message={t("ধন্যবাদ! আপনার বার্তা পৌঁছেছে। অফিস থেকে শীঘ্রই যোগাযোগ করা হবে।")} />
        <button
          type="button"
          className="btn"
          onClick={() => {
            setFields({ name: "", email: "", phone: "", subject: "", body: "" });
            setSent(false);
          }}
        >
          {t("আরেকটি বার্তা পাঠান")}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate aria-label={t("যোগাযোগ ফর্ম")}>
      {formError ? <ErrorAlert message={formError} /> : null}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field id="contact-name" label={t("আপনার নাম *")} error={errors.name}>
          <input
            id="contact-name"
            className="input"
            value={fields.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder={t("পুরো নাম")}
            autoComplete="name"
            aria-invalid={Boolean(errors.name)}
          />
        </Field>
        <Field id="contact-email" label={t("ইমেইল *")} error={errors.email}>
          <input
            id="contact-email"
            type="email"
            className="input"
            value={fields.email}
            onChange={(e) => set("email", e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
          />
        </Field>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field id="contact-phone" label={t("ফোন নম্বর (ঐচ্ছিক)")} error={errors.phone}>
          <input
            id="contact-phone"
            type="tel"
            inputMode="tel"
            className="input"
            value={fields.phone}
            onChange={(e) => set("phone", e.target.value)}
            placeholder="01XXXXXXXXX"
            autoComplete="tel"
            aria-invalid={Boolean(errors.phone)}
          />
        </Field>
        <Field id="contact-subject" label={t("বিষয় *")} error={errors.subject}>
          <input
            id="contact-subject"
            className="input"
            value={fields.subject}
            onChange={(e) => set("subject", e.target.value)}
            placeholder={t("যেমন: ভর্তি সংক্রান্ত জিজ্ঞাসা")}
            aria-invalid={Boolean(errors.subject)}
          />
        </Field>
      </div>
      <Field id="contact-body" label={t("বার্তা *")} error={errors.body}>
        <textarea
          id="contact-body"
          className="textarea"
          value={fields.body}
          onChange={(e) => set("body", e.target.value)}
          placeholder={t("আপনার প্রশ্ন বা বার্তা লিখুন…")}
          aria-invalid={Boolean(errors.body)}
        />
      </Field>
      <button type="submit" className="btn btn-primary" disabled={busy} aria-busy={busy}>
        {busy ? t("পাঠানো হচ্ছে…") : t("বার্তা পাঠান")}
      </button>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Login form                                                          */
/* ------------------------------------------------------------------ */

const ROLE_HOME: Record<string, string> = {
  ADMIN: "/portal/admin",
  TEACHER: "/portal/teacher",
  STUDENT: "/portal/student",
  GUARDIAN: "/portal/guardian",
};

export interface DemoAccount {
  role: string;
  email: string;
  password: string;
}

function safeNext(next: string | undefined): string | null {
  if (!next) return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return null;
  if (next === "/login" || next.startsWith("/login?") || next.startsWith("/login/")) return null;
  return next;
}

export function LoginForm({ next, demoAccounts }: { next?: string; demoAccounts?: DemoAccount[] }) {
  const t = useT();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("");

  // Warm the login path while the user reads the page: one idle
  // health ping wakes the serverless function, opens the pooled DB
  // connection and runs the per-instance seed check, so the actual
  // login click doesn't pay cold-start + connection setup. (Portal
  // route prefetch is deliberately not used: unauthenticated prefetch
  // hits the middleware redirect to /login and could cache it.)
  useEffect(() => {
    const warm = () => {
      void fetch("/api/health", { cache: "no-store" }).catch(() => null);
    };
    const idle = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (idle.requestIdleCallback) {
      const id = idle.requestIdleCallback(warm, { timeout: 1500 });
      return () => idle.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(warm, 400);
    return () => window.clearTimeout(id);
  }, []);

  const doLogin = async (loginEmail: string, loginPassword: string, label: string) => {
    if (busy) return;
    setBusy(true);
    setBusyLabel(label);
    setFormError("");
    const result = await apiPost<{
      user: { role: string; name: string }; destination?: string;
    }>("/api/auth/login", {
      email: loginEmail.trim(),
      password: loginPassword,
    });
    if (!result.ok) {
      setBusy(false);
      setBusyLabel("");
      setFormError(result.message);
      return;
    }
    const destination = safeNext(next)
      ?? safeNext(result.data.destination)
      ?? ROLE_HOME[result.data.user.role] ?? "/portal";
    // push alone fetches the portal; a following refresh() invalidated
    // the router cache and fetched it a second time, doubling the wait.
    router.push(destination);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!emailOk(email)) nextErrors.email = t("সঠিক ইমেইল ঠিকানা লিখুন।");
    if (!password) nextErrors.password = t("পাসওয়ার্ড লিখুন।");
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    void doLogin(email, password, t("লগইন হচ্ছে…"));
  };

  const demoLogin = (account: DemoAccount) => {
    setEmail(account.email);
    setPassword(account.password);
    setErrors({});
    void doLogin(account.email, account.password, t("{role} হিসেবে লগইন হচ্ছে…", { role: t(account.role) }));
  };

  return (
    <div>
      <form onSubmit={submit} noValidate aria-label={t("পোর্টাল লগইন ফর্ম")}>
        {formError ? <ErrorAlert message={formError} /> : null}
        <Field id="login-email" label={t("ইমেইল")} error={errors.email}>
          <input
            id="login-email"
            type="email"
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@campusmark.edu"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
          />
        </Field>
        <Field id="login-password" label={t("পাসওয়ার্ড")} error={errors.password}>
          <div className="flex gap-2">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              aria-invalid={Boolean(errors.password)}
            />
            <button
              type="button"
              className="btn shrink-0"
              style={{ minHeight: 48 }}
              onClick={() => setShowPassword((v) => !v)}
              aria-pressed={showPassword}
              aria-label={showPassword ? t("পাসওয়ার্ড লুকান") : t("পাসওয়ার্ড দেখান")}
            >
              {showPassword ? t("লুকান") : t("দেখান")}
            </button>
          </div>
        </Field>
        <button
          type="submit"
          className="btn btn-primary w-full"
          disabled={busy}
          aria-busy={busy}
          style={{ minHeight: 52 }}
        >
          {busy ? (
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" />
              {busyLabel || t("লগইন হচ্ছে…")}
            </span>
          ) : t("লগইন করুন")}
        </button>
        <p className="muted mt-3 text-center text-sm">
          {t("পাসওয়ার্ড ভুলে গেছেন? প্রতিষ্ঠানের অফিসে যোগাযোগ করুন — অ্যাডমিন নতুন পাসওয়ার্ড দিতে পারবেন।")}
        </p>
      </form>

      {demoAccounts && demoAccounts.length > 0 ? (
      <div className="mt-7 border-t pt-6" style={{ borderColor: "var(--border)" }}>
        <h2 className="text-center font-bold">{t("ডেমো অ্যাকাউন্টে এক ক্লিকে লগইন")}</h2>
        <div className="mt-4 grid grid-cols-1 gap-3">
          {demoAccounts.map((account) => (
            <button
              key={account.email}
              type="button"
              className="card p-4 text-left"
              style={{ minHeight: 44 }}
              disabled={busy}
              aria-busy={busy}
              onClick={() => demoLogin(account)}
              aria-label={t("{role} ডেমো অ্যাকাউন্টে লগইন করুন", { role: t(account.role) })}
            >
              <span className="flex items-center gap-2 font-bold">
                {busy ? (
                  <span
                    aria-hidden="true"
                    className="inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
                  />
                ) : null}
                {busy ? busyLabel || t("লগইন হচ্ছে…") : t(account.role)}
              </span>
              <span className="muted block break-all text-xs" style={{ fontFamily: "var(--font-en)" }}>
                {account.email}
              </span>
              <span className="muted block text-xs" style={{ fontFamily: "var(--font-en)" }}>
                {account.password}
              </span>
            </button>
          ))}
        </div>
        <p
          role="note"
          className="note-warning mt-4 rounded-2xl px-4 py-3 text-sm font-semibold"
        >
          {t("সতর্কতা: এগুলো ডেমো পাসওয়ার্ড। প্রকৃত শিক্ষার্থীর তথ্য ব্যবহারের আগে অবশ্যই সব ডেমো পাসওয়ার্ড পরিবর্তন/মুছে ফেলতে হবে।")}
        </p>
      </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Teachers filter                                                     */
/* ------------------------------------------------------------------ */

export interface TeacherCardData {
  id: string;
  name: string;
  designation: string;
  department: string;
  employeeId: string;
}

export function TeachersFilter({ teachers }: { teachers: TeacherCardData[] }) {
  const t = useT();
  const locale = useLocale();
  const [query, setQuery] = useState("");
  // null = all departments (sentinel stays language-independent).
  const [department, setDepartment] = useState<string | null>(null);

  const departments = useMemo(
    () => [null, ...Array.from(new Set(teachers.map((teacher) => teacher.department)))],
    [teachers],
  );

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return teachers.filter((teacher) => {
      if (department !== null && teacher.department !== department) return false;
      if (!q) return true;
      return [teacher.name, teacher.designation, teacher.department, teacher.employeeId]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [teachers, query, department]);

  return (
    <div>
      <div className="field">
        <label className="label" htmlFor="teacher-search">
          {t("শিক্ষক খুঁজুন")}
        </label>
        <input
          id="teacher-search"
          type="search"
          className="input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("নাম, পদবি, বিভাগ বা আইডি লিখুন…")}
        />
      </div>
      <div className="mb-6 flex gap-2 overflow-x-auto pb-2" role="group" aria-label={t("বিভাগ অনুযায়ী ছাঁকুন")}>
        {departments.map((dept) => (
          <button
            key={dept ?? "__all__"}
            type="button"
            className={`chip ${department === dept ? "active" : ""}`}
            style={{ minHeight: 44 }}
            aria-pressed={department === dept}
            onClick={() => setDepartment(dept)}
          >
            {dept ?? t("সব বিভাগ")}
          </button>
        ))}
      </div>

      <p className="muted mb-4 text-sm font-semibold" aria-live="polite">
        {t("{n} জন শিক্ষক দেখানো হচ্ছে", { n: num(shown.length, locale) })}
      </p>

      {shown.length === 0 ? (
        <div className="card p-8 text-center">
          <div className="text-xl font-bold">{t("কোনো শিক্ষক পাওয়া যায়নি")}</div>
          <p className="muted mt-2">{t("অন্য নাম বা বিভাগ দিয়ে খুঁজে দেখুন।")}</p>
          <button
            type="button"
            className="btn btn-primary mt-4"
            onClick={() => {
              setQuery("");
              setDepartment(null);
            }}
          >
            {t("সব শিক্ষক দেখুন")}
          </button>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((teacher) => (
            <li key={teacher.id} className="card p-5">
              <div className="flex items-center gap-4">
                <span
                  aria-hidden="true"
                  className="grid shrink-0 place-items-center rounded-3xl text-lg font-bold text-white"
                  style={{ width: 60, height: 60, background: "var(--grad)" }}
                >
                  {initials(teacher.name)}
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-bold">{teacher.name}</h2>
                  <p className="muted text-sm font-semibold">{teacher.designation}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Badge tone="blue">{t("{department} বিভাগ", { department: teacher.department })}</Badge>
                <span className="muted text-sm font-semibold" style={{ fontFamily: "var(--font-en)" }}>
                  {teacher.employeeId}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

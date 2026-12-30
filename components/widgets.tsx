"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import QRCode from "qrcode";
import { createPortal } from "react-dom";
import { useLocale, useT } from "@/components/locale";
import { monogram } from "@/components/ui";
import { num } from "@/lib/format";

export function MagneticLink({ href, children, primary }: {
  href: string; children: ReactNode; primary?: boolean;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  return (
    <Link
      ref={ref}
      href={href}
      className={`btn ${primary ? "btn-primary" : ""}`}
      onMouseMove={(e) => {
        const el = ref.current;
        if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * 0.18;
        const y = (e.clientY - r.top - r.height / 2) * 0.28;
        el.style.transform = `translate(${x}px, ${y}px)`;
      }}
      onMouseLeave={() => { if (ref.current) ref.current.style.transform = ""; }}
    >
      {children}
    </Link>
  );
}

export function HeroVisual({ mark = "CM", stats = [] }: {
  mark?: string;
  stats?: { label: string; value: string }[];
}) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  return (
    <div
      ref={ref}
      className="relative min-h-[380px] sm:min-h-[320px]"
      onMouseMove={(e) => {
        const r = ref.current?.getBoundingClientRect();
        if (!r) return;
        setTilt({
          x: ((e.clientX - r.left) / r.width - 0.5) * 14,
          y: ((e.clientY - r.top) / r.height - 0.5) * -12,
        });
      }}
      onMouseLeave={() => setTilt({ x: 0, y: 0 })}
      aria-hidden
    >
      <div className="hero-float absolute inset-x-4 top-6">
      <div
        className="card p-6"
        style={{
          transform: `perspective(900px) rotateY(${tilt.x}deg) rotateX(${tilt.y}deg)`,
          transition: "transform .25s ease-out",
          background: "linear-gradient(140deg, rgba(2,132,199,.18), rgba(79,70,229,.18) 55%, rgba(5,150,105,.18))",
        }}
      >
        <div className="flex items-center gap-4">
          <div className="grid place-items-center rounded-3xl text-white font-bold text-2xl"
            style={{ width: 72, height: 72, background: "var(--grad)", fontFamily: "var(--font-en)" }}>
            {mark}
          </div>
          <div>
            <div className="font-bold text-lg">Digital Campus</div>
            <div className="muted text-sm">Student · Teacher · Guardian · Admin</div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 mt-6 text-center">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-2xl p-3" style={{ background: "var(--chip)" }}>
              <div className="font-bold text-lg">{stat.value}</div>
              <div className="muted text-xs font-semibold">{t(stat.label)}</div>
            </div>
          ))}
        </div>
        <div className="mt-5 space-y-2">
          {[92, 78, 86].map((w, i) => (
            <div key={i} className="h-2.5 rounded-full" style={{ background: "var(--chip)" }}>
              <div className="h-2.5 rounded-full" style={{ width: `${w}%`, background: "var(--grad)" }} />
            </div>
          ))}
        </div>
      </div>
      </div>
      <div className="card px-4 py-3 absolute -bottom-2 left-0 font-bold text-sm"
        style={{ transform: `translate(${tilt.x * -0.7}px, ${tilt.y * 0.7}px)`, transition: "transform .25s" }}>
        {t("ডিজিটাল ক্যাম্পাস")}
      </div>
      <div className="card px-4 py-3 absolute top-0 right-0 font-bold text-sm"
        style={{ transform: `translate(${tilt.x * 0.8}px, ${tilt.y * -0.8}px)`, transition: "transform .25s" }}>
        {t("Ctrl + K — স্মার্ট সার্চ")}
      </div>
    </div>
  );
}

export function Countdown({ targetISO, title }: { targetISO: string; title: string }) {
  const t = useT();
  const locale = useLocale();
  const [left, setLeft] = useState<{ d: number; h: number; m: number } | "started" | null>(null);
  useEffect(() => {
    const tick = () => {
      const ms = new Date(targetISO).getTime() - Date.now();
      if (ms <= 0) { setLeft("started"); return; }
      const d = Math.floor(ms / 86400000);
      const h = Math.floor((ms % 86400000) / 3600000);
      const m = Math.floor((ms % 3600000) / 60000);
      setLeft({ d, h, m });
    };
    tick();
    const timer = setInterval(tick, 60000);
    return () => clearInterval(timer);
  }, [targetISO]);
  return (
    <div>
      <div className="font-bold">{title}</div>
      <div className="muted text-sm" aria-live="polite">
        {left === null
          ? "…"
          : left === "started"
            ? t("শুরু হয়ে গেছে")
            : t("{d} দিন {h} ঘণ্টা {m} মিনিট বাকি", {
                d: num(left.d, locale), h: num(left.h, locale), m: num(left.m, locale),
              })}
      </div>
    </div>
  );
}

export function FlipIdCard({ name, code, classLabel, roll, blood, guardianPhone, schoolName }: {
  name: string; code: string; classLabel: string; roll: number;
  blood: string | null; guardianPhone: string; schoolName: string;
}) {
  const t = useT();
  const locale = useLocale();
  const [flipped, setFlipped] = useState(false);
  const [qrUrl, setQrUrl] = useState("");
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(`${schoolName} | ${code} | ${name} | ${classLabel} | Roll ${roll}`, {
      width: 180, margin: 1, color: { dark: "#0B1120", light: "#ffffff" },
    }).then((url) => { if (alive) setQrUrl(url); }).catch(() => {});
    return () => { alive = false; };
  }, [schoolName, code, name, classLabel, roll]);
  return (
    <div className="id-scene">
      <div
        className={`id-card ${flipped ? "flipped" : ""}`}
        role="button" tabIndex={0}
        aria-label={t("ডিজিটাল আইডি কার্ড — উল্টাতে ক্লিক করুন")}
        onClick={() => setFlipped((v) => !v)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setFlipped((v) => !v); } }}
      >
        <div className="id-face print-exact" style={{ background: "linear-gradient(135deg,#0B1120,#1e2a52 55%,#0e3a4d)" }}>
          <div className="flex justify-between items-start">
            <div>
              <div className="font-bold text-lg" style={{ fontFamily: "var(--font-en)" }}>{schoolName}</div>
              <div className="text-xs opacity-80">Student Digital ID</div>
            </div>
            <div className="grid place-items-center rounded-2xl font-bold"
              style={{ width: 52, height: 52, background: "var(--grad)" }}>{monogram(schoolName)}</div>
          </div>
          <div className="mt-8">
            <div className="text-2xl font-bold">{name}</div>
            <div className="opacity-85 text-sm mt-1">{classLabel} · {t("রোল {n}", { n: num(roll, locale) })}</div>
            <div className="opacity-85 text-sm" style={{ fontFamily: "var(--font-en)" }}>{code}</div>
          </div>
          <div className="absolute bottom-4 left-5 text-xs opacity-70">{t("কার্ডটি উল্টাতে ক্লিক করুন ↻")}</div>
        </div>
        <div className="id-face id-back print-exact" style={{ background: "linear-gradient(135deg,#10203c,#0B1120 60%,#123528)" }}>
          <div className="flex gap-4 items-start">
            <div className="bg-white p-2 rounded-2xl shrink-0">
              {qrUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qrUrl} alt={t("QR কোড {code}", { code })} width={92} height={92} />
              ) : (
                <div style={{ width: 92, height: 92 }} aria-label={t("QR কোড {code}", { code })} />
              )}
            </div>
            <div className="text-sm space-y-1">
              <div><strong>{t("আইডি:")}</strong> {code}</div>
              <div><strong>{t("রক্তের গ্রুপ:")}</strong> {blood ?? "—"}</div>
              <div><strong>{t("জরুরি যোগাযোগ:")}</strong> {guardianPhone}</div>
              <div className="opacity-80 text-xs pt-2">
                {t("কার্ডটি পাওয়া গেলে প্রতিষ্ঠানের অফিসে জমা দিন।")}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function GalleryGrid({ items }: {
  items: { id: string; title: string; album: string; imageUrl: string }[];
}) {
  const t = useT();
  // null = all albums (sentinel stays language-independent).
  const [album, setAlbum] = useState<string | null>(null);
  const [open, setOpen] = useState<(typeof items)[number] | null>(null);
  const albums = [null, ...Array.from(new Set(items.map((i) => i.album)))];

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  const shown = album === null ? items : items.filter((i) => i.album === album);
  return (
    <div>
      <div className="flex gap-2 overflow-x-auto pb-3" role="group" aria-label={t("অ্যালবাম অনুযায়ী ছাঁকুন")}>
        {albums.map((a) => (
          <button key={a ?? "__all__"} type="button" aria-pressed={album === a}
            className={`chip ${album === a ? "active" : ""}`} onClick={() => setAlbum(a)}>
            {a ?? t("সব")}
          </button>
        ))}
      </div>
      <div className="columns-2 md:columns-3 gap-4">
        {shown.map((item) => (
          <button key={item.id} className="block w-full mb-4 break-inside-avoid text-left"
            onClick={() => setOpen(item)} aria-haspopup="dialog" aria-label={t("{title} বড় করে দেখুন", { title: item.title })}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.imageUrl} alt={item.title} loading="lazy"
              className="w-full rounded-3xl border" style={{ borderColor: "var(--border)" }} />
            <span className="block font-bold mt-2">{item.title}</span>
            <span className="muted text-sm">{item.album}</span>
          </button>
        ))}
      </div>
      {open ? createPortal((
        <div className="modal-wrap" role="dialog" aria-modal="true" aria-label={open.title}
          onClick={(e) => { if (e.target === e.currentTarget) setOpen(null); }}>
          <div className="glass view-in max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-3xl p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={open.imageUrl} alt={open.title}
              className="max-h-[70dvh] w-full rounded-2xl object-contain" />
            <div className="flex justify-between items-center mt-4 gap-3">
              <div>
                <strong>{open.title}</strong>
                <div className="muted text-sm">{open.album}</div>
              </div>
              <button className="btn btn-sm" autoFocus onClick={() => setOpen(null)}>{t("বন্ধ করুন")}</button>
            </div>
          </div>
        </div>
      ), document.body) : null}
    </div>
  );
}

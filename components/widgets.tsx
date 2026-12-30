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

/**
 * Hero slider: the glass campus card slides between highlights
 * (digital campus stats, admission, results portal, smart attendance,
 * library/events). Auto-advances, pauses on hover/touch/focus, when
 * the tab is hidden or the hero is off-screen; swipe/drag, dots,
 * prev/next and keyboard arrows all work. Transform-only animation,
 * fixed height (no layout shift), reduced-motion disables auto-play.
 */
export function HeroVisual({ mark = "CM", stats = [], admissionOpen = true }: {
  mark?: string;
  stats?: { label: string; value: string }[];
  admissionOpen?: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dragX, setDragX] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const touchX = useRef<number | null>(null);

  const slides = [
    {
      icon: mark, isMark: true,
      title: "Digital Campus",
      text: t("শিক্ষার্থী · শিক্ষক · অভিভাবক · অ্যাডমিন"),
      href: "/login", cta: t("পোর্টালে ঢুকুন"),
      bg: "linear-gradient(140deg, rgba(2,132,199,.20), rgba(79,70,229,.20) 55%, rgba(5,150,105,.20))",
    },
    {
      icon: "✎", isMark: false,
      title: admissionOpen ? t("ভর্তি চলছে — অনলাইনে আবেদন") : t("ভর্তি বন্ধ"),
      text: t("ছয়টি সহজ ধাপে আবেদন করুন, ট্র্যাকিং আইডি দিয়ে অবস্থা জানুন।"),
      href: "/admission", cta: t("এখনই আবেদন করুন"),
      bg: "linear-gradient(140deg, rgba(5,150,105,.22), rgba(2,132,199,.18) 60%, rgba(79,70,229,.16))",
    },
    {
      icon: "▤", isMark: false,
      title: t("রেজাল্ট ও মার্কশিট পোর্টালে"),
      text: t("GPA, মার্কশিট ও ফি রসিদ — শিক্ষার্থী ও অভিভাবক পোর্টালে সব একসঙ্গে।"),
      href: "/login", cta: t("পোর্টালে ঢুকুন"),
      bg: "linear-gradient(140deg, rgba(79,70,229,.22), rgba(2,132,199,.18) 60%, rgba(5,150,105,.16))",
    },
    {
      icon: "◉", isMark: false,
      title: t("স্মার্ট উপস্থিতি, সঙ্গে সঙ্গে খবর"),
      text: t("ডিজিটাল উপস্থিতি নেওয়ার সঙ্গে সঙ্গে অভিভাবকের কাছে পৌঁছে যায় তথ্য।"),
      href: "/about", cta: t("প্রতিষ্ঠান সম্পর্কে জানুন"),
      bg: "linear-gradient(140deg, rgba(2,132,199,.22), rgba(5,150,105,.18) 60%, rgba(79,70,229,.16))",
    },
    {
      icon: "▦", isMark: false,
      title: t("লাইব্রেরি, ক্লাব ও ইভেন্ট"),
      text: t("বিজ্ঞান মেলা, রোবোটিক্স ক্লাব, খেলাধুলা আর সমৃদ্ধ লাইব্রেরি — ক্যাম্পাসজুড়ে প্রাণ।"),
      href: "/gallery", cta: t("গ্যালারি দেখুন"),
      bg: "linear-gradient(140deg, rgba(217,119,6,.20), rgba(79,70,229,.18) 60%, rgba(2,132,199,.16))",
    },
  ];
  const count = slides.length;
  const go = (next: number) => setIndex(((next % count) + count) % count);

  useEffect(() => {
    if (paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let visible = true;
    const root = rootRef.current;
    const observer = root && "IntersectionObserver" in window
      ? new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { threshold: 0.25 })
      : null;
    if (root && observer) observer.observe(root);
    const timer = window.setInterval(() => {
      if (document.hidden || !visible) return;
      setIndex((i) => (i + 1) % count);
    }, 4500);
    return () => { window.clearInterval(timer); observer?.disconnect(); };
  }, [paused, count]);

  return (
    <div
      ref={rootRef}
      role="region"
      aria-roledescription="carousel"
      aria-label={t("হিরো স্লাইডার")}
      tabIndex={0}
      className="hero-slider relative w-full min-w-0 max-w-full outline-none"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") { e.preventDefault(); go(index + 1); }
        if (e.key === "ArrowLeft") { e.preventDefault(); go(index - 1); }
      }}
    >
      <div
        className="max-w-full overflow-hidden rounded-[24px]"
        style={{ touchAction: "pan-y" }}
        onPointerDown={(e) => { touchX.current = e.clientX; }}
        onPointerMove={(e) => {
          if (touchX.current !== null) setDragX(e.clientX - touchX.current);
        }}
        onPointerUp={() => {
          if (dragX <= -40) go(index + 1);
          else if (dragX >= 40) go(index - 1);
          touchX.current = null; setDragX(0);
        }}
        onPointerCancel={() => { touchX.current = null; setDragX(0); }}
      >
        <div
          className="flex"
          style={{
            transform: `translateX(calc(${-index * 100}% + ${dragX}px))`,
            transition: dragX === 0 ? "transform .55s cubic-bezier(.22,.8,.3,1)" : "none",
            willChange: "transform",
          }}
        >
          {slides.map((slide, i) => (
            <div
              key={slide.title}
              role="group"
              aria-roledescription="slide"
              aria-label={`${num(i + 1, locale)} / ${num(count, locale)}`}
              aria-hidden={i !== index}
              className="w-full shrink-0"
            >
              <div
                className="card flex h-[330px] min-w-0 flex-col p-5 sm:h-[310px] sm:p-6"
                style={{ background: slide.bg }}
              >
                <div className="flex items-center gap-4">
                  <div
                    className="grid shrink-0 place-items-center rounded-3xl text-2xl font-bold text-white"
                    style={{
                      width: 72, height: 72, background: "var(--grad)",
                      fontFamily: slide.isMark ? "var(--font-en)" : undefined,
                    }}
                    aria-hidden="true"
                  >
                    {slide.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="break-words text-lg font-bold leading-snug">{slide.title}</div>
                    <div className="muted mt-1 text-sm leading-snug">{slide.text}</div>
                  </div>
                </div>
                {i === 0 ? (
                  <>
                    <div className="mt-6 grid grid-cols-3 gap-3 text-center">
                      {stats.map((stat) => (
                        <div key={stat.label} className="min-w-0 rounded-2xl p-3" style={{ background: "var(--chip)" }}>
                          <div className="break-words text-lg font-bold">{stat.value}</div>
                          <div className="muted text-xs font-semibold">{t(stat.label)}</div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-5 space-y-2" aria-hidden="true">
                      {[92, 78, 86].map((w, bar) => (
                        <div key={bar} className="h-2.5 rounded-full" style={{ background: "var(--chip)" }}>
                          <div className="h-2.5 rounded-full" style={{ width: `${w}%`, background: "var(--grad)" }} />
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="mt-auto">
                    <Link
                      href={slide.href}
                      prefetch={true}
                      tabIndex={i === index ? 0 : -1}
                      className="btn btn-primary btn-sm"
                      style={{ minHeight: 44 }}
                    >
                      {slide.cta}
                    </Link>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 px-1">
        <button
          type="button"
          className="icon-btn hero-slider-btn"
          style={{ width: 44, height: 44 }}
          aria-label={t("আগের স্লাইড")}
          onClick={() => go(index - 1)}
        >
          <span aria-hidden="true">‹</span>
        </button>
        <div className="flex min-w-0 flex-1 items-center justify-center gap-1" role="tablist" aria-label={t("হিরো স্লাইডার")}>
          {slides.map((slide, i) => (
            <button
              key={slide.title}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={t("স্লাইড {n}", { n: num(i + 1, locale) })}
              onClick={() => go(i)}
              className="grid min-w-0 max-w-[44px] flex-1 place-items-center"
              style={{ height: 44 }}
            >
              <span
                aria-hidden="true"
                className="block rounded-full"
                style={{
                  width: i === index ? 26 : 9, height: 9,
                  background: i === index ? "var(--grad)" : "var(--border)",
                  transition: "width .35s ease, background .35s ease",
                }}
              />
            </button>
          ))}
        </div>
        <button
          type="button"
          className="icon-btn hero-slider-btn"
          style={{ width: 44, height: 44 }}
          aria-label={t("পরের স্লাইড")}
          onClick={() => go(index + 1)}
        >
          <span aria-hidden="true">›</span>
        </button>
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

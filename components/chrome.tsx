"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/components/locale";

export function ThemeToggle() {
  const t = useT();
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.dataset.theme === "dark");
  }, []);
  const toggle = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("cm_theme", next); } catch {}
    setDark(!dark);
  };
  return (
    <button className="icon-btn" onClick={toggle} aria-label={t("Dark / Light থিম বদলান")} title="Dark / Light">
      {dark ? "☀" : "◐"}
    </button>
  );
}

const navItems = [
  { href: "/", label: "হোম" },
  { href: "/about", label: "সম্পর্কে" },
  { href: "/academics", label: "একাডেমিক" },
  { href: "/notices", label: "নোটিস" },
  { href: "/gallery", label: "গ্যালারি" },
  { href: "/admission", label: "ভর্তি" },
  { href: "/contact", label: "যোগাযোগ" },
];

export function NavLinks() {
  const t = useT();
  const pathname = usePathname();
  return (
    <div className="nav-links flex items-center gap-1">
      {navItems.map((item) => {
        const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className="px-3 py-2 rounded-full font-semibold text-sm whitespace-nowrap"
            style={active
              ? { background: "var(--grad)", color: "#fff" }
              : { color: "var(--muted)" }}
            aria-current={active ? "page" : undefined}
          >
            {t(item.label)}
          </Link>
        );
      })}
    </div>
  );
}

const dockItems = [
  { href: "/", label: "হোম", icon: "⌂" },
  { href: "/notices", label: "নোটিস", icon: "▤" },
  { href: "/admission", label: "ভর্তি", icon: "✎" },
  { href: "/gallery", label: "গ্যালারি", icon: "▦" },
  { href: "/portal", label: "পোর্টাল", icon: "◉" },
];

export function Dock() {
  const t = useT();
  const pathname = usePathname();
  return (
    <nav className="dock glass no-print" aria-label={t("মোবাইল ন্যাভিগেশন")}>
      {dockItems.map((item) => {
        const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link key={item.href} href={item.href} className={active ? "active" : ""}
            aria-current={active ? "page" : undefined}>
            <span style={{ fontSize: "1.18rem", lineHeight: 1 }} aria-hidden>{item.icon}</span>
            {t(item.label)}
          </Link>
        );
      })}
    </nav>
  );
}

interface SearchItem { title: string; href: string; kind: string; }

export function CommandPalette() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [items, setItems] = useState<SearchItem[]>([]);
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const load = useCallback(async (query: string) => {
    try {
      const r = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
      const json = await r.json();
      if (json.ok) { setItems(json.data.items); setSel(0); }
    } catch {}
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) {
      setQ("");
      void load("");
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open, load]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => void load(q), 180);
    return () => clearTimeout(t);
  }, [q, open, load]);

  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-palette-index="${sel}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [sel, items]);

  const go = (item: SearchItem) => {
    setOpen(false);
    router.push(item.href);
  };

  return (
    <>
      <button className="icon-btn" onClick={() => setOpen(true)}
        aria-haspopup="dialog" aria-expanded={open}
        aria-label={t("খুঁজুন (Ctrl+K)")} title={t("খুঁজুন (Ctrl+K)")}>⌕</button>
      {open ? createPortal((
        <div className="palette-wrap" role="dialog" aria-modal="true" aria-label={t("কমান্ড প্যালেট")}
          onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="glass w-full max-w-xl rounded-3xl overflow-hidden view-in">
            <input
              ref={inputRef}
              className="input"
              style={{ border: "none", borderRadius: 0, fontSize: "1.05rem" }}
              placeholder={t("নোটিস, শিক্ষক, রেজাল্ট, ফি — খুঁজুন…  (Ctrl+K)")}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(s + 1, items.length - 1)); }
                if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
                if (e.key === "Enter" && items[sel]) go(items[sel]);
              }}
              aria-label={t("খুঁজুন")}
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={items.length > 0}
              aria-controls="command-palette-results"
            />
            <div ref={listRef} className="max-h-[50dvh] overflow-y-auto p-2" id="command-palette-results" role="listbox" aria-label={t("খোঁজার ফলাফল")}>
              {items.length === 0 ? (
                <p className="muted p-4 text-center">{t("কিছু পাওয়া যায়নি।")}</p>
              ) : items.map((item, i) => (
                <button
                  key={item.href + item.title}
                  data-palette-index={i}
                  role="option"
                  aria-selected={i === sel}
                  className="w-full text-left px-4 py-3 rounded-2xl flex justify-between gap-3"
                  style={i === sel ? { background: "var(--chip)" } : undefined}
                  onMouseEnter={() => setSel(i)}
                  onClick={() => go(item)}
                >
                  <span className="font-semibold truncate">{item.title}</span>
                  <span className="badge badge-blue">{t(item.kind)}</span>
                </button>
              ))}
            </div>
            <div className="muted text-xs px-4 py-2 border-t" style={{ borderColor: "var(--border)" }}>
              {t("↑↓ বাছাই · Enter খুলুন · Esc বন্ধ")}
            </div>
          </div>
        </div>
      ), document.body) : null}
    </>
  );
}

interface ChatMsg { text: string; who: "me" | "bot"; }

export function Chatbot({ schoolName }: { schoolName: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const t = setTimeout(() => inputRef.current?.focus(), 30);
    return () => {
      document.removeEventListener("keydown", onKey);
      clearTimeout(t);
    };
  }, [open]);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs, open]);

  const ask = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    setMsgs((m) => [...m, { text: q, who: "me" }]);
    setInput("");
    setBusy(true);
    try {
      const r = await fetch("/api/chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: q }),
      });
      const json = await r.json();
      setMsgs((m) => [...m, {
        text: json.ok ? json.data.reply : t("দুঃখিত, এখন উত্তর দেওয়া যাচ্ছে না।"),
        who: "bot",
      }]);
    } catch {
      setMsgs((m) => [...m, { text: t("সংযোগে সমস্যা হচ্ছে। আবার চেষ্টা করুন।"), who: "bot" }]);
    } finally {
      setBusy(false);
    }
  };

  const toggle = () => {
    setOpen((v) => {
      if (!v && msgs.length === 0) {
        setMsgs([{
          text: t("আসসালামু আলাইকুম! আমি {school} ক্যাম্পাস অ্যাসিস্ট্যান্ট। ভর্তি, ফি, রুটিন বা নোটিস নিয়ে জিজ্ঞেস করুন।", { school: schoolName }),
          who: "bot",
        }]);
      }
      return !v;
    });
  };

  return (
    <>
      <button className="chat-fab no-print" onClick={toggle}
        aria-haspopup="dialog" aria-expanded={open}
        aria-label={t("AI ক্যাম্পাস অ্যাসিস্ট্যান্ট")}>✦</button>
      {open ? createPortal((
        <section className="chat-panel glass no-print" role="dialog" aria-label={t("AI ক্যাম্পাস অ্যাসিস্ট্যান্ট")}>
          <div className="flex shrink-0 items-start justify-between p-4 border-b" style={{ borderColor: "var(--border)" }}>
            <div>
              <strong>✦ {t("ক্যাম্পাস অ্যাসিস্ট্যান্ট")}</strong>
              <div className="muted text-sm">{t("ভর্তি, ফি, রুটিন, নোটিস — জিজ্ঞেস করুন")}</div>
            </div>
            <button className="icon-btn" onClick={() => setOpen(false)} aria-label={t("বন্ধ করুন")}>✕</button>
          </div>
          <div ref={bodyRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
            {msgs.map((m, i) => (
              <div key={i} className={m.who === "me" ? "text-right" : ""}>
                <span
                  className="inline-block px-4 py-2 rounded-2xl text-left"
                  style={m.who === "me"
                    ? { background: "var(--grad)", color: "#fff" }
                    : { background: "var(--chip)" }}
                >
                  {m.text}
                </span>
              </div>
            ))}
            {busy ? <p className="muted text-sm">{t("লিখছে…")}</p> : null}
          </div>
          <div className="flex shrink-0 gap-2 overflow-x-auto px-4 pb-2">
            {["ভর্তি কবে?", "মাসিক ফি কত?", "পরীক্ষার রুটিন", "সর্বশেষ নোটিস", "যোগাযোগ"].map((q) => (
              <button key={q} className="chip" onClick={() => void ask(t(q))}>{t(q)}</button>
            ))}
          </div>
          <form
            className="flex shrink-0 gap-2 p-3"
            onSubmit={(e) => { e.preventDefault(); void ask(input); }}
          >
            <input ref={inputRef} className="input" placeholder={t("আপনার প্রশ্ন লিখুন…")} value={input}
              onChange={(e) => setInput(e.target.value)} aria-label={t("আপনার প্রশ্ন")} />
            <button className="btn btn-primary btn-sm" type="submit" disabled={busy}>{t("পাঠান")}</button>
          </form>
        </section>
      ), document.body) : null}
    </>
  );
}

export function LogoutButton() {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      className="btn btn-sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
        router.push("/login");
        router.refresh();
      }}
    >
      {t("লগআউট")}
    </button>
  );
}

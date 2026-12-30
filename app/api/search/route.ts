import { translator } from "@/lib/i18n";
import { localeFromRequest } from "@/lib/i18n-server";
import { ok, rateLimit, fail } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { loc, locField } from "@/lib/content-i18n";
import { listCachedNotices, listCachedTeacherCards } from "@/lib/public-data";

export const dynamic = "force-dynamic";

// Bangla source titles/kinds; translated per request below. Matching
// runs against both the Bangla source and the translated text, so a
// query in either language finds the page.
const pages = [
  { title: "হোম", href: "/", kind: "পেজ" },
  { title: "আমাদের সম্পর্কে", href: "/about", kind: "পেজ" },
  { title: "একাডেমিক", href: "/academics", kind: "পেজ" },
  { title: "শিক্ষক তালিকা", href: "/academics/teachers", kind: "পেজ" },
  { title: "নোটিস বোর্ড", href: "/notices", kind: "পেজ" },
  { title: "গ্যালারি", href: "/gallery", kind: "পেজ" },
  { title: "অনলাইন ভর্তি", href: "/admission", kind: "ভর্তি" },
  { title: "ভর্তি ট্র্যাকিং", href: "/admission/track", kind: "ভর্তি" },
  { title: "যোগাযোগ", href: "/contact", kind: "পেজ" },
  { title: "লগইন / পোর্টাল", href: "/login", kind: "পোর্টাল" },
  { title: "ফি পেমেন্ট", href: "/portal/student/fees", kind: "পোর্টাল" },
  { title: "রেজাল্ট ও মার্কশিট", href: "/portal/student/results", kind: "পোর্টাল" },
];

export async function GET(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`search:${ip}`, 120, 60 * 1000)) {
    return fail(429, "rate_limited", t("কিছুক্ষণ পরে আবার চেষ্টা করুন।"));
  }
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().toLowerCase();
  const [notices, teachers] = await Promise.all([
    listCachedNotices(), listCachedTeacherCards(),
  ]);
  const items = [
    ...pages.map((p) => ({
      title: t(p.title), href: p.href, kind: t(p.kind),
      haystack: `${p.title} ${p.kind} ${t(p.title)} ${t(p.kind)}`.toLowerCase(),
    })),
    ...notices.map((n) => ({
      title: locField(locale, n, "title"), href: `/notices/${n.id}`, kind: t("নোটিস"),
      haystack: `${n.title} ${n.titleEn} নোটিস ${t("নোটিস")}`.toLowerCase(),
    })),
    ...teachers.map((teacher) => ({
      title: `${loc(locale, teacher.name, teacher.nameEn)} — ${loc(locale, teacher.department, teacher.departmentEn)}`,
      href: "/academics/teachers", kind: t("শিক্ষক"),
      haystack: `${teacher.name} ${teacher.nameEn} ${teacher.department} ${teacher.departmentEn} শিক্ষক ${t("শিক্ষক")}`.toLowerCase(),
    })),
  ];
  const session = await getSession();
  void session;
  const filtered = q
    ? items.filter((i) => i.haystack.includes(q))
    : items.slice(0, 8);
  return ok({
    items: filtered.slice(0, 12).map(({ haystack, ...item }) => {
      void haystack;
      return item;
    }),
  });
}

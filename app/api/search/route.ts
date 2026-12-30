import { translator } from "@/lib/i18n";
import { localeFromRequest } from "@/lib/i18n-server";
import { ok, rateLimit, fail } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { getStore } from "@/lib/store";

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
  const t = translator(localeFromRequest(req));
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`search:${ip}`, 120, 60 * 1000)) {
    return fail(429, "rate_limited", t("কিছুক্ষণ পরে আবার চেষ্টা করুন।"));
  }
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().toLowerCase();
  const store = await getStore();
  const [notices, teachers, users] = await Promise.all([
    store.listNotices(), store.listTeachers(), Promise.resolve(null),
  ]);
  void users;
  const teacherNames = await Promise.all(
    teachers.map(async (teacher) =>
      (await store.findUserById(teacher.userId))?.name ?? ""),
  );
  const items = [
    ...pages.map((p) => ({
      title: t(p.title), href: p.href, kind: t(p.kind),
      haystack: `${p.title} ${p.kind} ${t(p.title)} ${t(p.kind)}`.toLowerCase(),
    })),
    // Notice titles / teacher names are stored content: shown as-is,
    // only the kind label is translated.
    ...notices.map((n) => ({
      title: n.title, href: `/notices/${n.id}`, kind: t("নোটিস"),
      haystack: `${n.title} নোটিস ${t("নোটিস")}`.toLowerCase(),
    })),
    ...teachers.map((teacher, i) => ({
      title: `${teacherNames[i]} — ${teacher.department}`,
      href: "/academics/teachers", kind: t("শিক্ষক"),
      haystack: `${teacherNames[i]} ${teacher.department} শিক্ষক ${t("শিক্ষক")}`.toLowerCase(),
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

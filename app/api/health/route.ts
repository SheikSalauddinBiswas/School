import { translator } from "@/lib/i18n";
import { localeFromRequest } from "@/lib/i18n-server";
import { ok } from "@/lib/api";
import { getStore, isDemoMode, storeMode } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const t = translator(localeFromRequest(req));
  const mode = storeMode();
  let database: "connected" | "demo" | "error" = mode === "database" ? "connected" : "demo";
  let detail = mode === "database"
    ? t("PostgreSQL (Neon) Prisma দিয়ে সংযুক্ত।")
    : t("Demo মোড: DATABASE_URL সেট করা নেই, seeded ডেটা সার্ভার মেমোরিতে থাকে এবং restart-এ reset হয়। Production persistence-এর জন্য Vercel-এ Neon সংযুক্ত করুন।");
  try {
    const store = await getStore();
    await store.getSettings();
  } catch (e) {
    database = "error";
    detail = t("ডেটাবেস কনফিগার করা আছে কিন্তু পৌঁছানো যাচ্ছে না। DATABASE_URL যাচাই করে migration চালান।");
    console.error("[health]", e);
  }
  return ok({
    status: database === "error" ? "degraded" : "ok",
    database,
    demo: isDemoMode(),
    mode,
    paymentGateway: isDemoMode() ? "simulated" : "not_configured",
    time: new Date().toISOString(),
    detail,
  });
}

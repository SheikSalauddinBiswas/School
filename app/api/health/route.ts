import { ok } from "@/lib/api";
import { getStore, isDemoMode, storeMode } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const mode = storeMode();
  let database: "connected" | "demo" | "error" = mode === "database" ? "connected" : "demo";
  let detail = mode === "database"
    ? "PostgreSQL (Neon) connected via Prisma."
    : "Demo mode: DATABASE_URL is not set, seeded data is kept in server memory and resets on restart. Connect Neon in Vercel for production persistence.";
  try {
    const store = await getStore();
    await store.getSettings();
  } catch (e) {
    database = "error";
    detail = "Database configured but not reachable. Check DATABASE_URL and run migrations.";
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

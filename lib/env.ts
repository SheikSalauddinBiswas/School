/**
 * Demo-mode gating.
 * Demo mode = no DATABASE_URL (seeded in-memory store for client demo),
 * or DEMO_MODE=true explicitly (demo data + simulated payments even with
 * a database connected). Anything else is production behaviour:
 * no auto-seed of demo data, no simulated payment charges.
 */
export function isDemoMode(): boolean {
  if (!process.env.DATABASE_URL) return true;
  const flag = (process.env.DEMO_MODE ?? "").trim().toLowerCase();
  return flag === "true" || flag === "1";
}

/** DB auto-seed of demo data is opt-in only. */
export function shouldSeedDemoData(): boolean {
  const demo = (process.env.DEMO_MODE ?? "").trim().toLowerCase();
  const seed = (process.env.SEED_DEMO_DATA ?? "").trim().toLowerCase();
  return demo === "true" || demo === "1" || seed === "true" || seed === "1";
}

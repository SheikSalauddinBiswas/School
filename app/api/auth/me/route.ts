import { ok, requireUser } from "@/lib/api";
import { isDemoMode, storeMode } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  return ok({
    user: auth.user,
    mode: storeMode(),
    demo: isDemoMode(),
    mustChangePassword: Boolean(auth.user.mustChangePassword),
  });
}

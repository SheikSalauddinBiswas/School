import { ok, requireUser } from "@/lib/api";
import { isDemoMode, storeMode } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireUser(undefined, req);
  if ("response" in auth) return auth.response;
  return ok({
    user: auth.user,
    mode: storeMode(),
    demo: isDemoMode(),
    mustChangePassword: Boolean(auth.user.mustChangePassword),
  });
}

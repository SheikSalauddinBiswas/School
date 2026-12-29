import { audit, handleStoreError, ok, requireUser } from "@/lib/api";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireUser(["ADMIN"]);
  if ("response" in auth) return auth.response;
  const store = await getStore();
  try {
    if (new URL(req.url).searchParams.get("export") === "1") {
      await audit(auth.user, "EXPORT", "Backup", null, "Full backup export");
      return ok({ backup: await store.exportAll() });
    }
    return ok({ audit: await store.listAudit() });
  } catch (e) {
    return handleStoreError(e);
  }
}

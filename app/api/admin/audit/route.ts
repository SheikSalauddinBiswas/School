import { translator } from "@/lib/i18n";
import { localeFromRequest } from "@/lib/i18n-server";
import { audit, handleStoreError, ok, requireUser } from "@/lib/api";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const t = translator(localeFromRequest(req));
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const store = await getStore();
  try {
    if (new URL(req.url).searchParams.get("export") === "1") {
      await audit(auth.user, "EXPORT", "Backup", null, t("সম্পূর্ণ ব্যাকআপ এক্সপোর্ট"));
      return ok({ backup: await store.exportAll() });
    }
    return ok({ audit: await store.listAudit() });
  } catch (e) {
    return handleStoreError(e, req);
  }
}

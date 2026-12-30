import { translator } from "@/lib/i18n";
import { localeFromRequest } from "@/lib/i18n-server";
import { validationMessage } from "@/lib/validation";
import { audit, fail, handleStoreError, ok, requireUser } from "@/lib/api";
import { getStore } from "@/lib/store";
import { z } from "zod";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const store = await getStore();
  return ok({ messages: await store.listMessages() });
}

export async function PATCH(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const parsed = z.object({ id: z.string().min(1) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("বার্তা বেছে নিন।"));
  const store = await getStore();
  try {
    const message = (await store.listMessages())
      .find((m) => m.id === parsed.data.id);
    if (!message) return fail(404, "not_found", t("বার্তা পাওয়া যায়নি।"));
    await store.markMessageRead(parsed.data.id);
    await audit(auth.user, "MARK_READ", "Message", parsed.data.id, message.subject);
    return ok({ saved: true });
  } catch (e) {
    return handleStoreError(e, req);
  }
}

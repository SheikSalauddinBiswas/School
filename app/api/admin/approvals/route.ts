import { translator } from "@/lib/i18n";
import { localeFromRequest } from "@/lib/i18n-server";
import { validationMessage } from "@/lib/validation";
import { applyLeaveDecision, applyProfileDecision } from "@/lib/approvals";
import { audit, fail, handleStoreError, ok, requireUser } from "@/lib/api";
import { getStore } from "@/lib/store";
import { z } from "zod";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const store = await getStore();
  const [leave, profileRequests] = await Promise.all([
    store.listLeave(), store.listProfileRequests(),
  ]);
  const withNames = await Promise.all(leave.map(async (l) => ({
    ...l, name: (await store.findUserById(l.userId))?.name ?? "—",
  })));
  return ok({ leave: withNames, profileRequests });
}

const schema = z.object({
  kind: z.enum(["leave", "profile"]),
  id: z.string().min(1),
  status: z.enum(["APPROVED", "REJECTED"]),
});

export async function POST(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("সিদ্ধান্ত ঠিকভাবে দিন।"));
  const store = await getStore();
  try {
    // Leave approval writes LEAVE attendance for students; profile
    // approval applies the requested field. Both 404/409 correctly.
    const result = parsed.data.kind === "leave"
      ? await applyLeaveDecision(store, parsed.data.id, parsed.data.status, auth.user.id, locale)
      : await applyProfileDecision(store, parsed.data.id, parsed.data.status, locale);
    if (!result.ok) return fail(result.status, result.code, result.message);
    await audit(auth.user, parsed.data.status,
      parsed.data.kind === "leave" ? "LeaveRequest" : "ProfileChangeRequest",
      parsed.data.id, "");
    return ok({ saved: true });
  } catch (e) {
    return handleStoreError(e, req);
  }
}

import { applyLeaveDecision } from "@/lib/approvals";
import { audit, fail, handleStoreError, ok, requireUser } from "@/lib/api";
import { getStore, uid } from "@/lib/store";
import { leaveSchema } from "@/lib/validation";
import { z } from "zod";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const store = await getStore();
  const all = await store.listLeave();
  return ok({
    leave: auth.user.role === "ADMIN" ? all : all.filter((l) => l.userId === auth.user.id),
  });
}

export async function POST(req: Request) {
  const auth = await requireUser(["STUDENT", "TEACHER", "GUARDIAN"]);
  if ("response" in auth) return auth.response;
  const parsed = leaveSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input", "ছুটির তারিখ ও কারণ ঠিকভাবে দিন।");
  const from = Date.parse(parsed.data.fromDate);
  const to = Date.parse(parsed.data.toDate);
  if (to < from) {
    return fail(400, "invalid_range", "শেষ তারিখ শুরুর তারিখের আগে হতে পারে না।");
  }
  if (to - from > 366 * 86400000) {
    return fail(400, "invalid_range", "ছুটির পরিসর এক বছরের বেশি হতে পারে না।");
  }
  const store = await getStore();
  try {
    const leave = await store.createLeave({
      id: uid("lev"), userId: auth.user.id, role: auth.user.role,
      ...parsed.data, status: "PENDING", createdAt: new Date().toISOString(),
    });
    await audit(auth.user, "CREATE", "LeaveRequest", leave.id, parsed.data.reason);
    return ok({ leave }, 201);
  } catch (e) {
    return handleStoreError(e);
  }
}

const decisionSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["APPROVED", "REJECTED"]),
});

export async function PATCH(req: Request) {
  const auth = await requireUser(["ADMIN"]);
  if ("response" in auth) return auth.response;
  const parsed = decisionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input", "সিদ্ধান্ত ঠিকভাবে দিন।");
  const store = await getStore();
  try {
    const result = await applyLeaveDecision(
      store, parsed.data.id, parsed.data.status, auth.user.id);
    if (!result.ok) return fail(result.status, result.code, result.message);
    await audit(auth.user, parsed.data.status, "LeaveRequest", parsed.data.id, "");
    return ok({ saved: true });
  } catch (e) {
    return handleStoreError(e);
  }
}

import { audit, fail, handleStoreError, ok, rateLimit } from "@/lib/api";
import { getStore, uid } from "@/lib/store";
import { contactSchema } from "@/lib/validation";

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`contact:${ip}`, 10, 10 * 60 * 1000)) {
    return fail(429, "rate_limited", "অনেকগুলো বার্তা পাঠানো হয়েছে। পরে চেষ্টা করুন।");
  }
  const parsed = contactSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input", "সব তথ্য ঠিকভাবে পূরণ করুন।");
  const store = await getStore();
  try {
  const message = await store.createMessage({
    id: uid("msg"), ...parsed.data, phone: parsed.data.phone ?? null,
    isRead: false, createdAt: new Date().toISOString(),
  });
  await audit(null, "CREATE", "Message", message.id, parsed.data.subject);
  return ok({ message: { id: message.id } }, 201);
  } catch (e) {
    return handleStoreError(e);
  }
}

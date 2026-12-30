import { translator } from "@/lib/i18n";
import { localeFromRequest } from "@/lib/i18n-server";
import { audit, fail, handleStoreError, ok, requireUser } from "@/lib/api";
import { getStore, uid } from "@/lib/store";
import { noticeSchema, validationMessage } from "@/lib/validation";
import { invalidatePublic, PUBLIC_TAGS } from "@/lib/cache-invalidate";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const store = await getStore();
  const params = new URL(req.url).searchParams;
  const category = params.get("category");
  const q = (params.get("q") ?? "").toLowerCase();
  let notices = await store.listNotices();
  if (category && category !== "ALL") notices = notices.filter((n) => n.category === category);
  if (q) notices = notices.filter((n) => (n.title + n.body).toLowerCase().includes(q));
  return ok({ notices });
}

export async function POST(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const parsed = noticeSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("নোটিসের তথ্য ঠিকভাবে দিন।"));
  const store = await getStore();
  try {
  const notice = await store.createNotice({
    id: uid("ntc"), ...parsed.data, fileName: null,
    publishedAt: new Date().toISOString(),
  });
  await audit(auth.user, "CREATE", "Notice", notice.id, notice.title);
  invalidatePublic(PUBLIC_TAGS.notices);
  return ok({ notice }, 201);
  } catch (e) {
    return handleStoreError(e, req);
  }
}

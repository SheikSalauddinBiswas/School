import { translator } from "@/lib/i18n";
import { localeFromRequest } from "@/lib/i18n-server";
import { audit, fail, handleStoreError, ok, requireUser } from "@/lib/api";
import { getStore, uid } from "@/lib/store";
import { eventSchema, gallerySchema, noticeSchema, settingsSchema, validationMessage } from "@/lib/validation";
import { z } from "zod";
import { invalidatePublic, PUBLIC_TAGS } from "@/lib/cache-invalidate";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const store = await getStore();
  const [settings, notices, gallery, events] = await Promise.all([
    store.getSettings(), store.listNotices(), store.listGallery(), store.listEvents(),
  ]);
  return ok({ settings, notices, gallery, events });
}

const bodySchema = z.object({ kind: z.enum(["notice", "gallery", "event", "settings"]) }).passthrough();

export async function POST(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const raw = await req.json().catch(() => null);
  const head = bodySchema.safeParse(raw);
  if (!head.success) return fail(400, "invalid_input",
      validationMessage(head.error, locale) ?? t("তথ্য ঠিকভাবে দিন।"));
  const store = await getStore();
  try {
    if (head.data.kind === "notice") {
      const parsed = noticeSchema.safeParse(raw);
      if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("নোটিসের তথ্য ঠিকভাবে দিন।"));
      const notice = await store.createNotice({
        id: uid("ntc"), ...parsed.data, fileName: null,
        publishedAt: new Date().toISOString(),
      });
      await audit(auth.user, "CREATE", "Notice", notice.id, notice.title);
      invalidatePublic(PUBLIC_TAGS.notices);
      return ok({ notice }, 201);
    }
    if (head.data.kind === "gallery") {
      const parsed = gallerySchema.safeParse(raw);
      if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("গ্যালারির তথ্য ঠিকভাবে দিন।"));
      const item = await store.createGalleryItem({ id: uid("gal"), ...parsed.data, kind: "image" });
      await audit(auth.user, "CREATE", "GalleryItem", item.id, item.title);
      invalidatePublic(PUBLIC_TAGS.gallery);
      return ok({ item }, 201);
    }
    if (head.data.kind === "event") {
      const parsed = eventSchema.safeParse(raw);
      if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("ইভেন্টের তথ্য ঠিকভাবে দিন।"));
      const event = await store.createEvent({ id: uid("evt"), ...parsed.data });
      await audit(auth.user, "CREATE", "Event", event.id, event.title);
      invalidatePublic(PUBLIC_TAGS.events);
      return ok({ event }, 201);
    }
    const parsed = settingsSchema.safeParse(raw);
    if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("সেটিংস ঠিকভাবে দিন।"));
    const settings = await store.updateSettings(parsed.data);
    await audit(auth.user, "UPDATE", "SiteSettings", "main", Object.keys(parsed.data).join(", "));
    invalidatePublic(PUBLIC_TAGS.settings);
    return ok({ settings });
  } catch (e) {
    return handleStoreError(e, req);
  }
}

// {kind:"notice"|"gallery"|"event", id} — legacy {noticeId} still works.
const deleteSchema = z.union([
  z.object({
    kind: z.enum(["notice", "gallery", "event"]),
    id: z.string().min(1),
  }),
  z.object({ noticeId: z.string().min(1) }),
]);

export async function DELETE(req: Request) {
  const locale = localeFromRequest(req);
  const t = translator(locale);
  const auth = await requireUser(["ADMIN"], req);
  if ("response" in auth) return auth.response;
  const parsed = deleteSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_input",
      validationMessage(parsed.error, locale) ?? t("মুছতে আইটেম বেছে নিন।"));
  const store = await getStore();
  const kind = "kind" in parsed.data ? parsed.data.kind : "notice";
  const id = "kind" in parsed.data ? parsed.data.id : parsed.data.noticeId;
  try {
    if (kind === "notice") await store.deleteNotice(id);
    else if (kind === "gallery") await store.deleteGalleryItem(id);
    else await store.deleteEvent(id);
    const entity = kind === "notice" ? "Notice"
      : kind === "gallery" ? "GalleryItem" : "Event";
    await audit(auth.user, "DELETE", entity, id, "");
    invalidatePublic(PUBLIC_TAGS.notices, PUBLIC_TAGS.gallery, PUBLIC_TAGS.events);
    return ok({ deleted: true });
  } catch (e) {
    return handleStoreError(e, req);
  }
}

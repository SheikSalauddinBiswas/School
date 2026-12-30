import type { Metadata } from "next";
import { EmptyState, PageHead } from "@/components/ui";
import { GalleryGrid } from "@/components/widgets";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";
import { locField } from "@/lib/content-i18n";
import { listCachedGallery } from "@/lib/public-data";


export async function generateMetadata(): Promise<Metadata> {
  const t = translator(await getLocale());
  return {
    title: t("গ্যালারি"),
    description: t("ক্যাম্পাস, ইভেন্ট, ক্লাব ও খেলাধুলার ছবির অ্যালবাম।"),
  };
}

export default async function GalleryPage() {
  const locale = await getLocale();
  const t = translator(locale);
  const items = await listCachedGallery();

  return (
    <div>
      <PageHead
        title={t("ক্যাম্পাস গ্যালারি")}
        sub={t(
          "বিজ্ঞান মেলা, ক্রীড়া প্রতিযোগিতা, ল্যাব, লাইব্রেরি ও সাংস্কৃতিক অনুষ্ঠানের মুহূর্তগুলো। অ্যালবাম বেছে ছবিতে ক্লিক করলেই বড় করে দেখা যাবে।",
        )}
      />
      {items.length === 0 ? (
        <EmptyState
          title={t("গ্যালারিতে এখনো ছবি যোগ হয়নি")}
          sub={t("নতুন ছবি প্রকাশিত হলে এখানে দেখা যাবে।")}
          href="/"
          cta={t("হোমে ফিরুন")}
        />
      ) : (
        <GalleryGrid
          items={items.map((item) => ({
            id: item.id,
            title: locField(locale, item, "title"),
            album: locField(locale, item, "album"),
            imageUrl: item.imageUrl,
          }))}
        />
      )}
    </div>
  );
}

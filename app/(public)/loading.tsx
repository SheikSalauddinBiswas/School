import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";

/**
 * Instant skeleton for every public navigation: the click paints this
 * immediately (prefetched shell) instead of waiting for the full
 * server response, so menu taps feel immediate on mobile and PC.
 */
export default async function PublicLoading() {
  const t = translator(await getLocale());
  return (
    <div aria-label={t("পেজ লোড হচ্ছে")} aria-busy="true" className="space-y-6">
      <div className="skeleton" style={{ minHeight: 180 }} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton" style={{ minHeight: 150 }} />
        ))}
      </div>
      <div className="skeleton" style={{ minHeight: 220 }} />
      <p className="muted text-center">{t("একটু অপেক্ষা করুন, তথ্য আসছে…")}</p>
    </div>
  );
}

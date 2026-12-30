import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";

export default async function PortalLoading() {
  const t = translator(await getLocale());
  return (
    <div aria-label={t("পোর্টাল লোড হচ্ছে")} aria-busy="true">
      <div className="skeleton mb-6" style={{ minHeight: 72 }} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton" style={{ minHeight: 110 }} />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="skeleton" style={{ minHeight: 260 }} />
        <div className="skeleton" style={{ minHeight: 260 }} />
      </div>
      <p className="muted text-center mt-6">{t("একটু অপেক্ষা করুন, তথ্য আসছে…")}</p>
    </div>
  );
}

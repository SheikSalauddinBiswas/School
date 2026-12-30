import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n-server";

export default async function LoginLoading() {
  const t = translator(await getLocale());
  return (
    <div
      aria-label={t("পেজ লোড হচ্ছে")}
      aria-busy="true"
      className="mx-auto w-full max-w-md space-y-4 px-4 py-16"
    >
      <div className="skeleton" style={{ minHeight: 90 }} />
      <div className="skeleton" style={{ minHeight: 320 }} />
      <p className="muted text-center">{t("একটু অপেক্ষা করুন, তথ্য আসছে…")}</p>
    </div>
  );
}

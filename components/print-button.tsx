"use client";

import { useT } from "@/components/locale";

export function PrintButton({ label = "প্রিন্ট / PDF" }: { label?: string }) {
  const t = useT();
  return (
    <button type="button" className="btn btn-sm no-print" onClick={() => window.print()}>
      {t(label)}
    </button>
  );
}

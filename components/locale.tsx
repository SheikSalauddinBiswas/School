"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  LOCALE_COOKIE,
  parseLocale,
  translator,
  type Locale,
  type Translator,
} from "@/lib/i18n";

const LOCALE_EVENT = "cm-locale-change";

function readLocale(): Locale {
  if (typeof document === "undefined") return "bn";
  const match = document.cookie
    .split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${LOCALE_COOKIE}=`));
  if (match) return parseLocale(match.slice(LOCALE_COOKIE.length + 1));
  return parseLocale(document.documentElement.lang);
}

const LocaleContext = createContext<Locale>("bn");

/** Server-seeded locale so client components SSR in the right language. */
export function LocaleProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: ReactNode;
}) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  useEffect(() => {
    setLocale(readLocale());
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<Locale>).detail;
      setLocale(detail === "en" ? "en" : "bn");
    };
    window.addEventListener(LOCALE_EVENT, onChange);
    return () => window.removeEventListener(LOCALE_EVENT, onChange);
  }, []);
  return (
    <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>
  );
}

/** Current locale in client components; updates instantly when toggled. */
export function useLocale(): Locale {
  return useContext(LocaleContext);
}

/** Bound translator for client components: `const t = useT(); t("হোম")` */
export function useT(): Translator {
  return translator(useLocale());
}

export function setLocaleCookie(locale: Locale) {
  document.cookie =
    `${LOCALE_COOKIE}=${locale}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
  document.documentElement.lang = locale;
  window.dispatchEvent(new CustomEvent<Locale>(LOCALE_EVENT, { detail: locale }));
}

/**
 * Compact animated language icon (md: icon only, little space).
 * A globe glyph with the current language letter (অ / A) at its centre;
 * tapping flips/rotates the globe and crossfades the letter. 44px touch
 * target, accessible label + tooltip name the action in the current language.
 */
export function LanguageToggle() {
  const locale = useLocale();
  const router = useRouter();
  const [spin, setSpin] = useState(0);

  const toggle = useCallback(() => {
    const next: Locale = locale === "bn" ? "en" : "bn";
    setSpin((v) => v + 1);
    setLocaleCookie(next);
    router.refresh();
  }, [locale, router]);

  const label =
    locale === "bn" ? "Switch to English" : "বাংলায় বদলান";

  return (
    <button
      type="button"
      onClick={toggle}
      className="icon-btn lang-icon-btn no-print"
      aria-label={label}
      title={label}
    >
      <span
        key={`${locale}-${spin}`}
        className="lang-icon-inner"
        aria-hidden="true"
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18" />
          <path d="M12 3c2.6 2.5 3.9 5.6 3.9 9S14.6 18.5 12 21c-2.6-2.5-3.9-5.6-3.9-9S9.4 5.5 12 3Z" />
        </svg>
        <span className="lang-icon-letter">{locale === "bn" ? "অ" : "A"}</span>
      </span>
    </button>
  );
}

import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "@/lib/seed-data";
import {
  fillMissingEnglishSettings,
  localizeDigits,
  localizedSettings,
} from "@/lib/settings-i18n";
import type { SiteSettings } from "@/lib/types";

/** Settings as seeded live before the English fields existed. */
const legacy: SiteSettings = {
  ...DEFAULT_SETTINGS,
  taglineEn: "",
  addressEn: "",
  principalNameEn: "",
  principalMessageEn: "",
  heroTitleEn: "",
  heroSubtitleEn: "",
  tickerTextEn: "",
};

describe("fillMissingEnglishSettings", () => {
  it("fills every empty English field from the seeded defaults", () => {
    const { settings, patch } = fillMissingEnglishSettings(legacy);
    expect(Object.keys(patch).sort()).toEqual([
      "addressEn",
      "heroSubtitleEn",
      "heroTitleEn",
      "principalMessageEn",
      "principalNameEn",
      "taglineEn",
      "tickerTextEn",
    ]);
    expect(settings.heroTitleEn).toBe(DEFAULT_SETTINGS.heroTitleEn);
    expect(settings.tickerTextEn).toContain("Admission open");
  });

  it("never overwrites English text an admin entered", () => {
    const edited = { ...legacy, heroTitleEn: "Our Own Headline" };
    const { settings, patch } = fillMissingEnglishSettings(edited);
    expect(settings.heroTitleEn).toBe("Our Own Headline");
    expect(patch.heroTitleEn).toBeUndefined();
  });

  it("is a no-op when all English fields are present", () => {
    const { patch } = fillMissingEnglishSettings(DEFAULT_SETTINGS);
    expect(patch).toEqual({});
  });
});

describe("localizedSettings", () => {
  it("English mode renders English hero/ticker/principal/address", () => {
    const en = localizedSettings(DEFAULT_SETTINGS, "en");
    expect(en.heroTitle).toBe("The Digital Campus of the Next Generation");
    expect(en.heroSubtitle).toContain("Admission, notices, results");
    expect(en.tickerText).toContain("Admission open for the 2027");
    expect(en.principalName).toBe("Professor Dr. Mahmudul Hasan");
    expect(en.principalMessage).toContain("Dear students and guardians");
    expect(en.address).toBe("123, College Road, Chattogram");
    expect(en.phone).toBe("01800-000000");
  });

  it("English mode falls back to Bangla when an English field is empty", () => {
    const en = localizedSettings(
      { ...DEFAULT_SETTINGS, heroTitleEn: "  " },
      "en",
    );
    expect(en.heroTitle).toBe(DEFAULT_SETTINGS.heroTitle);
  });

  it("Bangla mode is unchanged apart from Bangla phone digits", () => {
    const bn = localizedSettings(
      { ...DEFAULT_SETTINGS, phone: "01800-000000" },
      "bn",
    );
    expect(bn.heroTitle).toBe(DEFAULT_SETTINGS.heroTitle);
    expect(bn.tickerText).toBe(DEFAULT_SETTINGS.tickerText);
    expect(bn.phone).toBe("০১৮০০-০০০০০০");
  });
});

describe("localizeDigits", () => {
  it("converts both ways and leaves other characters alone", () => {
    expect(localizeDigits("০১৮০০-০০০০০০", "en")).toBe("01800-000000");
    expect(localizeDigits("+880 1800", "bn")).toBe("+৮৮০ ১৮০০");
  });
});

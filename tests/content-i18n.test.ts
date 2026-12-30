import { describe, expect, it } from "vitest";
import { loc, locField, locName, seededEn } from "@/lib/content-i18n";
import { buildSeed } from "@/lib/seed-data";

describe("content i18n", () => {
  it("prefers English field, falls back to seeded dictionary, then entered text", () => {
    expect(loc("en", "নোটিস", "Notice")).toBe("Notice");
    expect(loc("en", "গণিত")).toBe("Mathematics");
    expect(loc("en", "আমার নিজের লেখা")).toBe("আমার নিজের লেখা");
    expect(loc("bn", "গণিত", "Mathematics")).toBe("গণিত");
  });

  it("localises digits in English mode", () => {
    expect(loc("en", "০১৭১২-৩৪৫৬৭৮")).toBe("01712-345678");
    expect(loc("bn", "০১৭১২")).toBe("০১৭১২");
  });

  it("locField and locName read *En companions", () => {
    const notice = { title: "ছুটির নোটিস", titleEn: "Holiday notice" };
    expect(locField("en", notice, "title")).toBe("Holiday notice");
    expect(locField("bn", notice, "title")).toBe("ছুটির নোটিস");
    expect(locName("en", { name: "আরিফ হোসেন", nameEn: "Arif Hossain" }))
      .toBe("Arif Hossain");
    expect(seededEn("অভিভাবক ৩")).toBe("Guardian 3");
  });

  it("every seeded CMS row carries English content", async () => {
    const seed = await buildSeed();
    for (const n of seed.notices) {
      expect(n.titleEn.length).toBeGreaterThan(2);
      expect(n.bodyEn.length).toBeGreaterThan(10);
    }
    for (const g of seed.gallery) {
      expect(g.titleEn.length).toBeGreaterThan(2);
      expect(g.albumEn.length).toBeGreaterThan(2);
    }
    for (const e of seed.events) {
      expect(e.titleEn.length).toBeGreaterThan(2);
      expect(e.descriptionEn.length).toBeGreaterThan(5);
      expect(e.locationEn.length).toBeGreaterThan(2);
    }
    for (const u of seed.users) expect(u.nameEn.length).toBeGreaterThan(2);
    for (const c of seed.classes) expect(c.nameEn.length).toBeGreaterThan(2);
    for (const s of seed.subjects) expect(s.nameEn.length).toBeGreaterThan(1);
    for (const a of seed.assignments) {
      expect(a.titleEn.length).toBeGreaterThan(2);
      expect(a.descriptionEn.length).toBeGreaterThan(5);
    }
  });
});

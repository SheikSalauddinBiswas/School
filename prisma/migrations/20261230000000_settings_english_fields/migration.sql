-- English counterparts of the seeded/CMS site-settings text.
-- Existing rows get empty strings; the app fills only empty English
-- fields from the seeded defaults on load (never overwriting admin edits).
ALTER TABLE "SiteSettings" ADD COLUMN "taglineEn" TEXT NOT NULL DEFAULT '';
ALTER TABLE "SiteSettings" ADD COLUMN "addressEn" TEXT NOT NULL DEFAULT '';
ALTER TABLE "SiteSettings" ADD COLUMN "principalNameEn" TEXT NOT NULL DEFAULT '';
ALTER TABLE "SiteSettings" ADD COLUMN "principalMessageEn" TEXT NOT NULL DEFAULT '';
ALTER TABLE "SiteSettings" ADD COLUMN "heroTitleEn" TEXT NOT NULL DEFAULT '';
ALTER TABLE "SiteSettings" ADD COLUMN "heroSubtitleEn" TEXT NOT NULL DEFAULT '';
ALTER TABLE "SiteSettings" ADD COLUMN "tickerTextEn" TEXT NOT NULL DEFAULT '';

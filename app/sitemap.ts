import type { MetadataRoute } from "next";
import { listCachedNotices } from "@/lib/public-data";

export const revalidate = 3600;

const PUBLIC_ROUTES: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }[] = [
  { path: "/", priority: 1, changeFrequency: "daily" },
  { path: "/about", priority: 0.8, changeFrequency: "monthly" },
  { path: "/academics", priority: 0.8, changeFrequency: "weekly" },
  { path: "/academics/teachers", priority: 0.7, changeFrequency: "monthly" },
  { path: "/notices", priority: 0.9, changeFrequency: "daily" },
  { path: "/gallery", priority: 0.6, changeFrequency: "weekly" },
  { path: "/admission", priority: 0.9, changeFrequency: "weekly" },
  { path: "/admission/track", priority: 0.5, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.7, changeFrequency: "monthly" },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://ctgschoolapp.vercel.app").replace(/\/$/, "");
  const now = new Date();

  const entries: MetadataRoute.Sitemap = PUBLIC_ROUTES.map((route) => ({
    url: `${base}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  try {
    const notices = await listCachedNotices();
    for (const notice of notices) {
      entries.push({
        url: `${base}/notices/${notice.id}`,
        lastModified: new Date(notice.publishedAt),
        changeFrequency: "monthly",
        priority: 0.6,
      });
    }
  } catch {
    // Sitemap still serves the static public routes if the store is unavailable.
  }

  return entries;
}

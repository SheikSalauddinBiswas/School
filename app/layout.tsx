import type { Metadata, Viewport } from "next";
import { Hind_Siliguri, Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import type { CSSProperties, ReactNode } from "react";
import "./globals.css";

const hindSiliguri = Hind_Siliguri({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin", "bengali"],
  variable: "--font-bn",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-en",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  weight: ["400", "500", "600", "700", "800"],
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://ctgschoolapp.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "CampusMark School & College",
    template: "%s | CampusMark School & College",
  },
  description:
    "আগামী প্রজন্মের ডিজিটাল ক্যাম্পাস — ভর্তি, নোটিস, রেজাল্ট, উপস্থিতি ও ফি একটাই স্মার্ট প্ল্যাটফর্মে। শিক্ষার্থী, শিক্ষক ও অভিভাবকের জন্য আলাদা নিরাপদ পোর্টাল।",
  applicationName: "CampusMark School & College",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icon.svg",
    shortcut: "/icon.svg",
    apple: "/icon.svg",
  },
  openGraph: {
    type: "website",
    locale: "bn_BD",
    url: "/",
    siteName: "CampusMark School & College",
    title: "CampusMark School & College — Futuristic Digital Campus",
    description:
      "ভর্তি, নোটিস, রেজাল্ট, উপস্থিতি ও ফি — সবকিছু একটাই স্মার্ট প্ল্যাটফর্মে।",
    images: [{ url: "/icon.svg", alt: "CampusMark" }],
  },
  twitter: {
    card: "summary",
    title: "CampusMark School & College",
    description: "আগামী প্রজন্মের ডিজিটাল ক্যাম্পাস।",
    images: ["/icon.svg"],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0B1120",
};

// Runs before first paint so a saved dark theme never flashes light.
const themeInitScript = `(function(){try{var t=localStorage.getItem("cm_theme");if(t==="dark"||t==="light"){document.documentElement.dataset.theme=t;}}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  // Inline custom properties guarantee the self-hosted next/font families win
  // over the named stacks declared in globals.css @theme (--font-bn/--font-en).
  const fontVars = {
    "--font-bn": `${hindSiliguri.style.fontFamily}, ${plusJakarta.style.fontFamily}, system-ui, sans-serif`,
    "--font-en": `${spaceGrotesk.style.fontFamily}, ${plusJakarta.style.fontFamily}, system-ui, sans-serif`,
  } as CSSProperties;

  return (
    <html
      lang="bn"
      data-theme="light"
      suppressHydrationWarning
      className={`${hindSiliguri.variable} ${spaceGrotesk.variable} ${plusJakarta.variable}`}
      style={fontVars}
    >
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <div className="aurora" aria-hidden="true">
          <div className="orb orb-a" />
          <div className="orb orb-b" />
          <div className="orb orb-c" />
          <div className="gridlines" />
        </div>
        {children}
      </body>
    </html>
  );
}

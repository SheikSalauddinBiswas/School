"use client";

import dynamic from "next/dynamic";

/**
 * Chatbot + command palette are heavy interactive widgets that nobody
 * needs for first paint: load them after the page is interactive so
 * navigation stays blazing fast. Placeholders keep the exact same
 * size so nothing shifts when they arrive.
 */
export const LazyCommandPalette = dynamic(
  () => import("./chrome-widgets").then((m) => m.CommandPalette),
  {
    ssr: false,
    loading: () => (
      <span className="icon-btn" aria-hidden="true" style={{ visibility: "hidden" }}>
        ⌕
      </span>
    ),
  },
);

export const LazyChatbot = dynamic(
  () => import("./chrome-widgets").then((m) => m.Chatbot),
  { ssr: false, loading: () => null },
);

export const LazyPasswordChangeBanner = dynamic(
  () => import("./forms-portal").then((m) => m.PasswordChangeBanner),
  { ssr: false, loading: () => null },
);

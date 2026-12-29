# UI/UX — CampusMark Digital Campus

Full 16-page client UI/UX design file (PDF) was delivered separately;
this note records how the build implements it.

## Identity
- Neo-Glass & Cyber-Academic: Deep Slate #0B1120, Frosted Pearl #F8FAFC,
  Electric Cyan #0EA5E9, Royal Indigo #6366F1, Emerald Glow #10B981.
- Typography: Hind Siliguri (Bangla) + Space Grotesk / Plus Jakarta Sans.
- Dual theme: Light default, Deep Midnight dark, persisted, no flash
  (inline theme-init script), smooth transition, reduced-motion respected.
- Glass cards (backdrop blur), aurora + grid backdrop, gradient accents.

## Signature elements
Live announcement ticker · interactive hero with holographic cards and
parallax tilt · bento stats + event countdown · Ctrl+K command palette
backed by /api/search · scroll timeline · desktop glass navbar + mobile
bottom dock with active-route state · AI campus assistant (rule-based
from real settings/notices via /api/chat) · magnetic buttons ·
3D flip student ID card with QR-style back · SVG charts (attendance
donut, GPA/fees bars) · skeleton loading, calm Bangla empty/error states.

## Rules honoured
- Mobile-first; 44px+ touch targets; no clipped labels at 360px;
  long Bangla labels wrap, never truncate identifiers or money.
- `[hidden]{display:none!important}` regression guard (the previous
  build's stuck-overlay bug) plus no full-screen boot overlay at all.
- Print styles for marksheet, fee receipt, admit card and notice.
- Accessibility: labels on inputs, focus-visible rings, aria on dialogs/
  palette/chatbot/dock, contrast-checked badges in both themes.
- PWA: manifest, theme colour, standalone display, safe-area dock.

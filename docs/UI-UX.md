# UI/UX Summary — CampusMark

Condensed companion to the full **16-page UI/UX design file (PDF)**
delivered with the project (`school-project-ui-ux-design.pdf`): cover,
brand identity, colour/typography specimens, component library,
sitemap, five user flows, screen-by-screen specs with phone-frame
mocks, motion/responsive/accessibility guidelines, design tokens,
developer handoff notes and QA checklist.

## Identity — Neo-Glass & Cyber-Academic

| Token | Value | Use |
|---|---|---|
| Deep Slate | `#0B1120` | Dark background, ticker, footer, ID card |
| Soft Off-white | `#F8FAFC` | Light background (default theme) |
| Electric Cyan | `#0EA5E9` | Primary accent, links, focus |
| Royal Indigo | `#6366F1` | Gradient mid, charts |
| Emerald Glow | `#10B981` | Success, paid/present, gradient end |
| Rose / Amber | `#F43F5E` / `#F59E0B` | Due/absent, late/pending |

- **Themes:** Frosted Pearl (light, default) and Deep Midnight Glass
  (dark), one-tap toggle, choice remembered.
- **Type:** Hind Siliguri for Bangla, Space Grotesk / Plus Jakarta Sans
  for English numerals and headings.
- **Surfaces:** glass cards (`backdrop-blur`), thin neon-tinted borders,
  aurora glows + subtle grid backdrop, radius 20px cards / pill buttons.
- **Signature elements:** live ticker, holographic hero cards with
  parallax, bento stats, Ctrl+K command palette, mobile floating dock,
  AI assistant chatbot, magnetic buttons, skeleton loading,
  3D flip student ID card, scroll-telling timeline.

## UX principles applied

- Mobile-first; bottom dock within thumb reach; no clipped labels at
  phone width; 16px inputs (no iOS zoom).
- Every flow completable end-to-end in the demo (admission → admin
  approval → student login; attendance → guardian notification;
  marks → GPA; fee → QR receipt; notice → public board).
- Calm feedback: toasts in Bangla, honest “simulated payment” notes,
  empty/loading/error states designed, double-submit prevented on
  payment/admission.
- Status language is consistent everywhere: Paid/Due, Present/Late/
  Absent, Pending/Shortlisted/Approved/Rejected badges.
- Accessibility: visible focus, aria labels on icon controls,
  `prefers-reduced-motion` respected, contrast-checked badge colours
  in both themes.

## Sample-name note

The UI/UX PDF and this standalone copy use the sample institution name
**CampusMark** until the client's own name/logo are set (Admin → CMS).
Credit: **Design & Developed by Dhara Dev**.

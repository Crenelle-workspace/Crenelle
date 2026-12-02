# Crenelle Landing Page — Design System & Architecture Specification (`design.md`)

This document outlines the design system, typography, sculptural masking, and interactive architecture of the **Crenelle Landing Page**, aligned seamlessly with `/about`, `/pricing`, and `/faq`.

---

## 1. Executive Summary & Design Philosophy

Crenelle pairs **editorial luxury hospitality** with **Apple-like clarity and restraint**—built around Crenelle's signature **threshold / arch motif**, real candid human photography, warm copper (`#BF8430`) lighting, and cohesive `Cormorant Garamond` + `Syne` typography.

### Design Principles
1. **Sculptural Masks over Rigid Boxes**: Explicit arbitrary radii (`rounded-t-[13rem]`, `rounded-[2rem]`, `rounded-tr-[6rem]`, `rounded-bl-[6rem]`, `rounded-full`) and curved SVG paths give images, cards, and transitions organic warmth without altering dashboard CSS radius tokens.
2. **Real Human Photography**: 100% real, candid Unsplash photography (`images.unsplash.com`), verified visually for warmth and cultural authenticity.
3. **One Idea per Scroll Beat**: Kinetic arch portal hero with curved copper ribbon → scroll-scrubbed manifesto → sculptural format gallery → evolved 4-card product bento (featuring a tactile 4-theme pass finish switcher) → scroll-drawn winding copper lifecycle path → luminous arch horizon CTA → monumental footer wordmark.
4. **Cohesive Dual-Theme Legibility**: Supports Dark Mode (`#0C0B09`) and Light Mode (`#FAFAFA`) with dedicated `--copper-ink` contrast tokens and explicit `text-stone-100` / `text-stone-300` over dark imagery.

---

## 2. Typography (`app/layout.tsx`)

- **Display (`--font-display`)**: `Cormorant Garamond` (`400`, `500`, `600`, `700`, normal & italic).
- **Body / UI (`--font-sans`)**: `Syne` (`400`, `500`, `600`, `700`, `800`) — shared seamlessly across `/`, `/about`, `/pricing`, and `/faq`.
- **Technical / Telemetry (`--font-mono`)**: `JetBrains Mono` (`400`, `500`, `600`) for dates, currencies, and pass metadata.

---

## 3. Page Sections & Components

| Section | Component / File | Key Highlights |
| :--- | :--- | :--- |
| Floating Glass Header | [site-header.tsx](file:///c:/Users/olana/OneDrive/Documents/crenelle/components/landing/site-header.tsx) | Floating pill bar, horizontal Icon + Wordmark lockup, `ModeToggle`, `Sign In` / `Go to Dashboard` pill CTA |
| Kinetic Arch Hero | [arch-hero-stage.tsx](file:///c:/Users/olana/OneDrive/Documents/crenelle/components/landing/arch-hero-stage.tsx) | Centered headline, tilted floating callouts, scroll-reactive 3-frame masked triptych, arched copper SVG ribbon |
| Editorial Manifesto | [scroll-manifesto.tsx](file:///c:/Users/olana/OneDrive/Documents/crenelle/components/landing/scroll-manifesto.tsx) | Scroll-scrubbed word illumination (`useScroll`) + tilted callout badges |
| Sculptural Formats (`#showcase`) | [tilt-event-card.tsx](file:///c:/Users/olana/OneDrive/Documents/crenelle/components/landing/tilt-event-card.tsx) | 6 real-photo format cards with `arch`, `leaf-right`, `leaf-left`, and `pill-arch` masks |
| Evolved Product Bento (`#features`) | [evolved-suite-bento.tsx](file:///c:/Users/olana/OneDrive/Documents/crenelle/components/landing/evolved-suite-bento.tsx) | Showcase pages (speakers/agenda/FAQ/AI summary), 4-theme Pass Finish Switcher (`QrMatrix`), 5-currency Paystack `T+1` payouts, browser scanner + co-host teams + PDFs |
| Hosting Lifecycle (`#lifecycle`) | [lifecycle-path.tsx](file:///c:/Users/olana/OneDrive/Documents/crenelle/components/landing/lifecycle-path.tsx) | Scroll-drawn winding copper SVG S-curve connecting 4 alternating milestones |
| Horizon CTA & Footer | [landing-page-client.tsx](file:///c:/Users/olana/OneDrive/Documents/crenelle/app/landing-page-client.tsx) & [site-footer.tsx](file:///c:/Users/olana/OneDrive/Documents/crenelle/components/landing/site-footer.tsx) | Curved arch horizon CTA + footer with legal entity metadata and monumental faded wordmark band |

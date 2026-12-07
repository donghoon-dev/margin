# 0002. Mobile-First Next.js PWA on Vercel (`icn1`) with Korean-Only UI

- **Date**: 2026-12-07
- **Category**: Engineering & Product
- **Status**: Accepted

## Context

Margin must work seamlessly on both mobile (reading on commute, snapping a book page for OCR, reviewing SRS cards) and desktop (longer trilingual summaries and margin commentary). Sibling projects `staple` and `hankkeut` already run Next.js 16 + React 19 + Tailwind CSS 4 on Vercel Hobby. Meanwhile, although Margin trains reading and writing across Korean (`ko`), English (`en`), and Japanese (`ja`), supporting multiple UI locales (`[lang]` routing, translation dictionaries, bilingual static pages) adds substantial surface area.

## Options Considered

1. **Next.js App Router PWA on Vercel (`icn1` Seoul) with Korean-only UI (`ko`)**:
   - *Pros*: Reuses the exact `staple` / `hankkeut` deployment pipeline, installs cleanly to mobile home screens as a PWA (`Margin`), avoids cross-Pacific latency between Vercel and Seoul Supabase by pinning `regions: ["icn1"]` in `vercel.json`, and eliminates all UI i18n routing/dictionary complexity.
   - *Cons*: App chrome and AI coaching explanations are exclusively in Korean.
2. **Multilingual UI (`[lang]` segment + cookie proxy as in `staple` ADR 0012)**:
   - *Pros*: UI chrome can switch between Korean, English, and Japanese.
   - *Cons*: Multiplies copy maintenance across every screen before the core daily habit loop is even validated, despite the creator being a native Korean speaker.
3. **Native mobile app (React Native / Swift)**:
   - *Pros*: Deeper OS share-sheet hooks.
   - *Cons*: Heavy build/distribution friction and slower iteration on desktop writing flows.

## Decision

Adopt **Option 1**:
- Build a responsive, mobile-first **Next.js App Router PWA** deployed to **Vercel** pinned to Seoul (`icn1`).
- Keep **all UI/UX chrome and AI coaching explanations strictly in Korean (`ko`, `해요체`, `word-break: keep-all`)** with no multi-locale routing.
- Keep **article content and user output language selection fully trilingual (`ko` / `en` / `ja`)**, where corrected rewrite examples match the chosen output language while diagnostic explanations remain in Korean.

## Consequences

- Faster MVP delivery and cleaner Next.js App Router tree (`src/app/...` without `[lang]`).
- Pinning `"regions": ["icn1"]` from Day 1 avoids the US-East-to-Seoul round-trip latency encountered in early `staple` releases.

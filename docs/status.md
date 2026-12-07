# Project Status (`docs/status.md`)

> Last updated: 2026-12-07

## Current Summary

- **Phase / Milestone**: Phase 0 Complete (Product Specification & Foundational ADRs `0001`–`0005` locked in); ready for Phase 1 MVP scaffolding.
- **Service Name**: **`Margin`** (`margin`) — *"읽고, 적고, 내 것으로."*
- **Working Tree / Verification**: Documentation scaffold initialized; Next.js app not yet scaffolded.

## Completed Recently

- Finalized service name **`Margin` (`margin`)** and updated original Korean proposal ([Marginalia 기획서.md](file:///Users/a1234/Downloads/Marginalia%20기획서.md)).
- Aligned core scope decisions with owner:
  - Repository `docs/` in **English**; app UI/UX and AI coaching explanations in **Korean-only (`ko`)** ([ADR 0002](./adr/0002-nextjs-pwa-korean-ui-on-vercel.md)).
  - Co-host backend in **`hankkeut`'s Seoul Supabase project** under isolated PostgreSQL schema **`margin`** with **ephemeral OCR (0 bytes image storage)** ([ADR 0003](./adr/0003-shared-supabase-isolated-margin-schema.md)).
  - Cached per-article `reference_points`, dual-axis grading (Comprehension vs. Expression), and separated `thesis` (1-line) vs. `summary` tracks ([ADR 0004](./adr/0004-ai-grading-cached-rubric-and-ocr.md)).
  - **Self-contained in-app SRS** for words, expressions, and concepts + paragraph/quote-anchored inline annotations ([ADR 0005](./adr/0005-in-app-srs-and-quote-anchored-annotations.md)).

## Active Work-In-Progress & Next Exact Step

1. **Optional Directory Rename Check**: Confirm whether to rename `/Users/a1234/workspace/lang` → `/Users/a1234/workspace/margin` before installing `node_modules`.
2. **Phase 1 Step 1 — Next.js 16 PWA & Domain Core Scaffold**:
   - Initialize Next.js 16 + React 19 + Tailwind CSS 4 + TypeScript + Zod 4 + Vitest (`package.json` name `"margin"`).
   - Implement pure domain modules & unit tests in `src/domain/`:
     - Paragraph segmentation & language detection helpers (`ko` / `en` / `ja`)
     - Quote-anchored highlight matcher (`TextQuoteSelector` within `paragraphs[]`)
     - In-app SRS interval scheduler (`Again / Hard / Good / Easy`)
     - Grading rubric schemas (`thesis` vs. `summary`, Comprehension vs. Expression)
3. **Phase 1 Step 2 — Server-Only AI Layer (`src/ai/`) & URL/OCR Ingestion**:
   - Build `MarginAIProvider`, `GeminiProvider` (fallback chain + lean JSON schemas), and `MockProvider` (so the entire loop runs offline without keys).
   - Add URL article extractor + client-side image downscaler (`≤1280px`) for ephemeral OCR.
4. **Phase 1 Step 3 — Supabase `margin` Schema Migration & Korean Editorial UI**:
   - Author `supabase/migrations/0001_margin_init.sql` (`create schema margin`, explicit grants, owner-only RLS).
   - Build Korean PWA screens: Home (`오늘`), Ingest (`새 글 넣기`), Reader + Margin Notes + Card Capture (`읽기`), Output & AI Feedback (`요약·채점`), In-App SRS (`복습`), and Archive (`기록`).

## Human Console Checklist (When Connecting Production Supabase & Vercel)

- [ ] Apply `supabase/migrations/0001_margin_init.sql` in `hankkeut`'s Supabase SQL Editor.
- [ ] Add `margin` to `hankkeut` Supabase *Settings → Data API → Exposed schemas*.
- [ ] Add `http://localhost:3000/**` and `https://<margin-project>.vercel.app/**` to `hankkeut` Supabase *Authentication → URL Configuration → Redirect URLs* (keep `hankkeut`'s `Site URL` unchanged).
- [ ] Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `GEMINI_API_KEY` in `.env.local` and Vercel env vars.

## Attempted Approaches & Dead Ends (Do Not Repeat)

- *Inherited from sibling project `staple`*:
  - Always keep `"regions": ["icn1"]` in `vercel.json` so Vercel functions run in Seoul adjacent to Supabase.
  - Keep Gemini `responseJsonSchema` constraints lean (avoid deeply nested high-cardinality enums that trigger `Gemini 400: too many states for serving`); enforce strict invariants in Zod post-parse.
  - Revoke default `ALL` privileges on new Supabase tables/schemas from `anon`/`authenticated` and grant explicit CRUD only to `authenticated`.

## Open Decisions (Requires User Alignment)

- None blocking Phase 1 MVP scaffolding.

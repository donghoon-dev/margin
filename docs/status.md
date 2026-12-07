# Project Status (`docs/status.md`)

> Last updated: 2026-12-07

## Current Summary

- **Phase / Milestone**: **Phase 1 MVP (`v0.1.0`) Built, Pushed to GitHub, and Provisioned on Supabase (`margin` schema)** — awaiting 1-tap GitHub Mobile 2FA to grant Vercel GitHub App repo access and finish production deploy.
- **Service Name**: **`Margin`** (`margin`) — *"읽고, 적고, 내 것으로."*
- **Repository**: `https://github.com/donghoon-dev/margin`
- **Working Tree / Verification**: `typecheck`, `lint`, `test` (15/15), and `build` passing.

## Completed Recently

- Finalized service name **`Margin` (`margin`)** and updated original proposal ([Marginalia 기획서.md](file:///Users/a1234/Downloads/Marginalia%20기획서.md)).
- Authored English product specs (`docs/product/concept.md`, `docs/product/naming.md`, `docs/product/ai-layer.md`) and foundational ADRs `0001`–`0005`.
- Built and verified Phase 1 MVP (`v0.1.0`):
  - **Domain Core (`src/domain/`)**: Trilingual script detector (`ko`/`en`/`ja`), paragraph splitter, W3C `TextQuoteSelector` quote-anchored highlight matcher (`anchors.ts`), Anki-style SM-2 in-app SRS scheduler (`srs.ts`), and Seoul-date streak & separated `thesis`/`summary` score trend calculators (`stats.ts`).
  - **Server-Only AI Layer (`src/ai/`)**: `GeminiProvider` (`gemini-3.5-flash-lite,gemini-3.5-flash,gemini-3.8-flash` fallback, 1s retry, 20s timeout, lean constrained JSON schemas) + deterministic offline `MockProvider` covering ephemeral OCR, per-article `reference_points` extraction, dual-axis Comprehension/Expression grading, and one-tap contextual vocabulary explanation.
  - **Supabase `margin` Schema (`supabase/migrations/0001_margin_init.sql`)**: Idempotent `schema margin` creation (`articles`, `annotations`, `outputs`, `feedbacks`, `cards`, `sessions`) with strict privilege revocation, explicit `authenticated` CRUD grants, and owner-only RLS (`(select auth.uid()) = user_id`), touching zero `public` objects in `hankkeut`.
  - **Korean Editorial PWA UI (`src/app/`)**: `/today`, `/ingest` (`웹 링크` / `직접 입력` / `사진 OCR` / `기출 지문`), `/articles/[id]` (reader + inline margin notes + vocabulary card capture + dual-axis grading & retry), `/review` (in-app SRS session & card manager), `/archive`, `/sign-in`, `/privacy`, `/changelog`, plus PWA icons and offline Service Worker shell.

## Active Work-In-Progress & Next Exact Step

1. **Completed Cloud Provisioning**:
   - [x] Created public GitHub repository `https://github.com/donghoon-dev/margin` and pushed `main`.
   - [x] Applied `supabase/migrations/0001_margin_init.sql` in `hankkeut` Supabase (`bdrxgtfgjrzxxywlnbqv`).
   - [x] Added `margin` to Supabase *Settings → Data API → Exposed schemas* (alongside `public`, `graphql_public`, `cadence`).
   - [x] Verified `http://localhost:3000/**` in Supabase Auth *Redirect URLs* (leaving `Site URL` unchanged).
   - [x] Created dedicated `margin` API key in Google AI Studio.
2. **Remaining Deployment Step (Awaiting Owner GitHub 2FA)**:
   - [ ] Owner approves GitHub Mobile 2FA on `https://github.com/settings/installations/93033841` and grants Vercel GitHub App access to `donghoon-dev/margin`.
   - [ ] Deploy `donghoon-dev/margin` on Vercel (`icn1` Seoul) with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `GEMINI_API_KEY`.
   - [ ] Add `https://<margin-production-domain>/**` to Supabase Auth *Redirect URLs* and verify live `/sign-in`.

## Attempted Approaches & Dead Ends (Do Not Repeat)

- **`next/font/google` (`Gowun_Batang`) offline build failure**: `next/font/google` performs a build-time HTTP fetch to `fonts.googleapis.com`, causing `next build` to fail inside offline sandboxes or air-gapped CI. Loading `Gowun Batang` via `<link rel="stylesheet">` alongside Pretendard CDN in `src/app/layout.tsx` keeps offline and production builds 100% deterministic.
- *Inherited from sibling project `staple`*:
  - Keep `"regions": ["icn1"]` in `vercel.json` so Vercel functions run in Seoul adjacent to Supabase.
  - Keep Gemini `responseJsonSchema` constraints lean and validate strict invariants in Zod post-parse.
  - Revoke default `ALL` privileges on new Supabase tables/schemas from `anon`/`authenticated` and grant explicit CRUD only to `authenticated`.

## Open Decisions (Requires User Alignment)

- None blocking `v0.1.0` deployment.

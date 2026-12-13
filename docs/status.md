# Project Status (`docs/status.md`)

> Last updated: 2026-12-13

## Current Summary

- **Phase / Milestone**: **Phase 1.8 Optional Self-Timed Reading & Speed Trend (`v0.6.0`)** — Added a user-started reading stopwatch in the reader header (`ReadingTimer`), persisted per article in `articles.reference_points.readingLogs` with zero DB migration ([ADR 0007](./adr/0007-optional-self-timed-reading-logs.md)), and a per-language `읽기 속도` trend section on `/archive`.
- **Service Name**: **`Margin`** (`margin`) — *"읽고, 적고, 내 것으로."*
- **Production URL**: `https://margin-mu-pink.vercel.app`
- **Repository**: `https://github.com/donghoon-dev/margin`
- **Working Tree / Verification**: `typecheck`, `lint`, `test` (23/23), and `build` passing.

## Completed Recently

- **Shipped `v0.6.0` Optional Self-Timed Reading & Speed Trend ([ADR 0007](./adr/0007-optional-self-timed-reading-logs.md))**:
  - **Reader Stopwatch (`src/app/articles/[id]/reading-timer.tsx`)**: Quiet `시간 재기` link next to `약 N분`; never auto-starts. A fixed pill shows the clock with `멈춤/계속`, `다 읽음`, and two-tap `✕` discard; state survives tab reloads via `localStorage`. After saving, the header shows the last time and units-per-minute.
  - **Storage (`recordReadingTimeAction`, `src/server/rows.ts`)**: Appends `{ seconds, units, recordedAt }` (5 s–6 h, max 50 per article) to `reference_points.readingLogs`; units counted server-side (`countReadingUnits`: `en` words, `ko`/`ja` non-whitespace characters) and frozen per log.
  - **Archive Speed Trend (`summarizeReadingSpeed`, `src/app/archive/archive-view.tsx`)**: Per-language time-weighted average, session count, total minutes, earliest-vs-latest window change (%), and a 16-session sparkline.
- **Shipped `v0.5.0` JLPT N1 Grammar, Expression & Vocabulary Analyzer**:
  - **Japanese N1 Study Engine (`src/domain/japanese-study.ts`, `src/ai/`, `src/server/actions.ts`)**: Added `analyzeJapaneseStudy` across `MarginAIProvider` (`GeminiProvider` + `MockProvider`) extracting 6–8 JLPT N1/advanced grammar patterns (`문법`), collocations/idioms (`표현`), and kanji vocabulary (`어휘`) with hiragana readings, Korean nuance notes, and bilingual example sentences; persisted inside `margin.articles.reference_points.jaStudy` (`jsonb`) without disturbing `ReferencePoints` pre-warming, and pre-populated across curated Japanese passages (`0ms`).
  - **Hairline N1 Study Panel & 1-Tap/Bulk SRS Deck Export (`src/app/articles/[id]/reader-workspace.tsx`)**: Added a quiet `N1 문법·표현 분석 ↓` header shortcut and collapsible hairline study panel (`전체 · 문법 · 표현 · 어휘` filters) with deduplicated per-item `+ 단어장` (with Undo toast) and `미저장 N개 모두 담기` (`saveJapaneseStudyCardsAction`) storing the Japanese example sentence directly on the flashcard front (`context_sentence`) and `[읽기: 히라가나]` + Korean nuance + translation on the back.
- **Shipped `v0.4.0` Fast Single-Call Grading, Korean-Only Writing & Mobile Anti-Zoom ([ADR 0006](./adr/0006-korean-only-writing-and-single-call-grading.md))**:
  - **Single-Call Critical-Path Grading (`src/domain/curated-readings.ts`, `src/ai/`, `src/server/actions.ts`)**: Embedded static `referencePoints` across all 6 curated readings (`0ms`), added Next.js `after()` background `reference_points` pre-warming on custom article creation, added `gradeOutputWithReference` single-request fallback, trimmed output JSON verbosity (`rewrites` max 1, `coachingKo` ≤2 sentences), and switched `503` to immediate model fall-through (`12s` timeout).
  - **Optimistic Inline Grading UX & Korean-Only Writing (`src/app/articles/[id]/reader-workspace.tsx`)**: Removed the `[한국어 | 영어 | 일본어]` writing language toggle so summaries/theses always compose in Korean (`ko`), and closed the bottom writing sheet immediately on submit to show the user's pinned sentence with live inline status steps directly below the article.
  - **Always-Clickable Curated Shelf & Mobile Anti-Zoom (`src/app/today/`, `src/components/magic-ingest-box.tsx`, `src/app/review/`, `src/app/archive/`)**: Converted already-opened curated readings into direct `<Link>` rows to the existing article (preventing duplicate inserts and Next.js Router Cache `loadingId` lockups) and raised mobile font sizes on every `<input>`/`<textarea>` to `16px` (`text-base sm:text-sm`) so iOS Safari never auto-zooms on focus.
- **Shipped `v0.3.0` Ultra-Minimal Paper Edition**: Flattened `/today`, `/articles/[id]`, `/review`, and `/archive` to a borderless warm-paper & hairline layout and verified all live production flows in Chrome.

- **Shipped `v0.2.0` Minimal Editorial UX & Quick-Win Backlog**:
  - **Zero-Form Magic Ingest (`src/components/magic-ingest-box.tsx`, `magicIngestAction`)**: Collapsed 4 tabs and 7 form inputs into one input box + photo scan button (`isLikelyUrl` auto-extracts URLs; pasted prose auto-detects language & title; advanced fields tucked into optional drawer), embedded directly on `/today` and wired to PWA `share_target` (`/ingest?url=&text=&title=`).
  - **3-Tab Minimal Navigation & Focused Home (`src/components/bottom-nav.tsx`, `src/app/today/page.tsx`)**: Consolidated bottom tabs to `오늘 · 복습 · 서재` (auto-hidden inside `/articles/[id]` for distraction-free reading), moved longitudinal score average cards exclusively to `서재 (/archive)`, and added estimated reading time (`약 N분 · M문단`) plus a 6-passage curated reading shelf (`src/domain/curated-readings.ts` covering `ko`, `en`, `ja` Aozora Bunko, and an analytical `exam` passage with pre-populated official rubric).
  - **Immersive Book-Like Reader (`src/app/articles/[id]/reader-workspace.tsx`)**: Removed per-paragraph button headers, added mobile-friendly `selectionchange` drag pill (`여백 메모` / 1-tap `AI 단어장` via `quickCreateVocabCardAction` with undo toast and Japanese `[읽기: 히라가나]` furigana prompt), moved output composition into a sticky bottom sheet with `localStorage` draft auto-save (`useSyncExternalStore`), and streamlined the feedback card with progressive `<details>` disclosure.
- Finalized service name **`Margin` (`margin`)** and updated original proposal ([Marginalia 기획서.md](file:///Users/a1234/Downloads/Marginalia%20기획서.md)).
- Authored English product specs (`docs/product/concept.md`, `docs/product/naming.md`, `docs/product/ai-layer.md`) and foundational ADRs `0001`–`0005`.
- Built and verified Phase 1 MVP (`v0.1.0`):
  - **Domain Core (`src/domain/`)**: Trilingual script detector (`ko`/`en`/`ja`), paragraph splitter, W3C `TextQuoteSelector` quote-anchored highlight matcher (`anchors.ts`), Anki-style SM-2 in-app SRS scheduler (`srs.ts`), and Seoul-date streak & separated `thesis`/`summary` score trend calculators (`stats.ts`).
  - **Server-Only AI Layer (`src/ai/`)**: `GeminiProvider` (`gemini-3.5-flash-lite,gemini-3.5-flash,gemini-3.8-flash` fallback, 1s retry, 20s timeout, lean constrained JSON schemas) + deterministic offline `MockProvider` covering ephemeral OCR, per-article `reference_points` extraction, dual-axis Comprehension/Expression grading, and one-tap contextual vocabulary explanation.
  - **Supabase `margin` Schema (`supabase/migrations/0001_margin_init.sql`)**: Idempotent `schema margin` creation (`articles`, `annotations`, `outputs`, `feedbacks`, `cards`, `sessions`) with strict privilege revocation, explicit `authenticated` CRUD grants, and owner-only RLS (`(select auth.uid()) = user_id`), touching zero `public` objects in `hankkeut`.
  - **Korean Editorial PWA UI (`src/app/`)**: `/today`, `/ingest` (`웹 링크` / `직접 입력` / `사진 OCR` / `기출 지문`), `/articles/[id]` (reader + inline margin notes + vocabulary card capture + dual-axis grading & retry), `/review` (in-app SRS session & card manager), `/archive`, `/sign-in`, `/privacy`, `/changelog`, plus PWA icons and offline Service Worker shell.

## Active Work-In-Progress & Next Exact Step

1. **Completed `v0.1.0` Cloud Provisioning & Production Launch**:
   - [x] Created public GitHub repository `https://github.com/donghoon-dev/margin` and pushed `main`.
   - [x] Applied `supabase/migrations/0001_margin_init.sql` in `hankkeut` Supabase (`bdrxgtfgjrzxxywlnbqv`).
   - [x] Added `margin` to Supabase *Settings → Data API → Exposed schemas* (`public`, `graphql_public`, `cadence`, `margin`).
   - [x] Registered `http://localhost:3000/**` and `https://margin-mu-pink.vercel.app/**` in Supabase Auth *Redirect URLs* (leaving `Site URL` unchanged).
   - [x] Created dedicated `margin` API key in Google AI Studio and deployed `https://margin-mu-pink.vercel.app` on Vercel (`icn1` Seoul).
2. **Next Iteration (After 2 Weeks of Daily Habit Dogfooding)**:
   - Calibrate grading prompt strictness across 5+ real Korean/English/Japanese passages and weekend CSAT (`수능 국어 독서`) passages.
   - Begin **Phase 2 — Critical Thinking**: Argument decomposition (`claim / evidence / hidden premise / weak link`), counterargument sparring, and AI-graded Concept SRS cards.

## Attempted Approaches & Dead Ends (Do Not Repeat)

- **Supabase Data API `PGRST106: Invalid schema: margin` after initial schema exposure**: Adding `margin` under *Integrations → Data API → Settings → Exposed schemas* updated Supabase's control-plane `config/postgrest` (`db_schema = "public,graphql_public,cadence,margin"`), but the running PostgREST worker booted before propagation with only `10 Relations` (`public` + `cadence`), returning `HTTP 406` (`Invalid schema: margin`) on `/rest/v1/*`. Running `NOTIFY pgrst, 'reload config'; NOTIFY pgrst, 'reload schema';` in SQL Editor did **not** pick up the new schema because Supabase passes `db_schema` via PostgREST process config rather than `pg_db_role_setting`. Toggling `margin` off → Save → on → Save in Data API Settings restarted PostgREST (`SIGTERM`) and loaded all `16 Relations, 24 Relationships`. Always verify `/logs/postgrest-logs` relation count after exposing a new Postgres schema.
- **`next/font/google` (`Gowun_Batang`) offline build failure**: `next/font/google` performs a build-time HTTP fetch to `fonts.googleapis.com`, causing `next build` to fail inside offline sandboxes or air-gapped CI. Loading `Gowun Batang` via `<link rel="stylesheet">` alongside Pretendard CDN in `src/app/layout.tsx` keeps offline and production builds 100% deterministic.
- **Turbopack `@tailwindcss/turbopack` partial `.next` cache after sandboxed panic**: `@tailwindcss/turbopack` spawns a child CSS loader IPC worker blocked inside restricted macOS sandboxes; if a sandboxed `next build` panics, run `rm -rf .next` before running `next build` unsandboxed so stale partial Turbopack cache entries do not replay the panic.
- *Inherited from sibling project `staple`*:
  - Keep `"regions": ["icn1"]` in `vercel.json` so Vercel functions run in Seoul adjacent to Supabase.
  - Keep Gemini `responseJsonSchema` constraints lean and validate strict invariants in Zod post-parse.
  - Revoke default `ALL` privileges on new Supabase tables/schemas from `anon`/`authenticated` and grant explicit CRUD only to `authenticated`.

## Open Decisions (Requires User Alignment)

- None blocking `v0.1.0` deployment.

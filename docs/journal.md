# Work Journal (`docs/journal.md`)

## 2026-12-07

- Finalized service name **`Margin` (`margin`, *"읽고, 적고, 내 것으로."*)** from the original `Marginalia` proposal and updated [Marginalia 기획서.md](file:///Users/a1234/Downloads/Marginalia%20기획서.md).
- Initialized git repository and English cross-agent documentation scaffold (`AGENTS.md`, `CLAUDE.md`, `.env.example`, `vercel.json`, `docs/README.md`, `docs/status.md`, `docs/product/concept.md`, `docs/product/naming.md`).
- Recorded foundational ADRs `0001`–`0005`:
  - `0001`: Documentation-first handoff workflow.
  - `0002`: Next.js PWA on Vercel (`icn1` Seoul) with Korean-only UI (`ko`) and trilingual (`ko`/`en`/`ja`) reading/writing support.
  - `0003`: Co-hosting inside `hankkeut`'s Supabase project via isolated PostgreSQL schema `margin` (`db: { schema: "margin" }`), Google Sign-In required, zero secret keys, and ephemeral OCR (0 bytes image storage).
  - `0004`: Cached per-article `reference_points` rubric, dual-axis scoring (Comprehension vs. Expression), and separated `thesis` (1-line) vs. `summary` tracks.
  - `0005`: Self-contained in-app SRS (`margin.cards`) and paragraph + quote-anchored margin annotations resilient to post-OCR edits.
- Implemented **Phase 1 MVP (`v0.1.0`)**:
  - Scaffolded Next.js 16.4.6 + React 19 + Tailwind CSS 4 + Zod 4 + Vitest PWA with pure-Node generated icons and offline Service Worker shell.
  - Built pure domain modules (`src/domain/`) with 15 passing Vitest unit tests covering trilingual detection, quote-anchored highlights surviving typo edits, SM-2 SRS scheduling, streaks, Gemini 503 model fallback, and SSRF-safe URL HTML extraction.
  - Authored idempotent `supabase/migrations/0001_margin_init.sql` isolating all 6 tables inside PostgreSQL schema `margin` (`db: { schema: "margin" }`).
  - Built full Korean editorial UI (`/today`, `/ingest`, `/articles/[id]`, `/review`, `/archive`, `/sign-in`, `/privacy`, `/changelog`) and verified `lint`, `typecheck`, `test`, and `next build`.
- Provisioned cloud infrastructure:
  - Created GitHub repository `donghoon-dev/margin` and pushed `main`.
  - Applied `0001_margin_init.sql` on `hankkeut` Supabase project (`bdrxgtfgjrzxxywlnbqv`), exposed `margin` schema in Data API settings, and verified `http://localhost:3000/**` in Auth Redirect URLs without touching `Site URL` or `public` tables.
  - Created `margin` Gemini API key in Google AI Studio; paused at GitHub sudo-mode 2FA (`https://github.com/settings/installations/93033841`) to grant Vercel GitHub App access to `donghoon-dev/margin`.
  - Deployed `donghoon-dev/margin` to Vercel (`https://margin-mu-pink.vercel.app`, pinned to `icn1` Seoul) with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `GEMINI_API_KEY`.
  - Added `https://margin-mu-pink.vercel.app/**` to `hankkeut` Supabase Auth Redirect URLs and verified live `/sign-in`, `/privacy`, and `/changelog` screens (`HTTP 200`, zero console errors).

## 2026-12-08

- Diagnosed and resolved production sample-article save failure (`글을 저장하지 못했어요`) on `https://margin-mu-pink.vercel.app`:
  - Vercel runtime logs showed `[createArticleAction] Invalid schema: margin` (`HTTP 406` / `PGRST106` on `POST /rest/v1/articles`), while Supabase PostgREST logs showed the worker had loaded only `10 Relations` (`public` + `cadence`) despite Data API settings displaying `4 of 4 schemas exposed`.
  - Confirmed SQL `NOTIFY pgrst, 'reload config'` does not reload platform-managed `db_schema` on Supabase; toggled `margin` off → Save → on → Save in Data API Settings to trigger a clean PostgREST restart (`SIGTERM`), confirming `Schema cache loaded 16 Relations, 24 Relationships` in `/logs/postgrest-logs`.
- Designed and implemented **`v0.2.0` Minimal Editorial UX & Quick-Win Backlog**:
  - Replaced the 4-tab / 7-field ingestion screen with `MagicIngestBox` (`magicIngestAction` auto-detecting standalone URLs vs. prose + 1-tap ephemeral OCR + collapsed optional metadata) directly on `/today`, and registered PWA `share_target` in `manifest.ts`.
  - Simplified navigation from 4 bottom tabs to 3 (`오늘 · 복습 · 서재`), hiding the bottom nav inside `/articles/[id]` so the Reader owns a single sticky writing bar.
  - Rebuilt `ReaderWorkspace` into a distraction-free book view: stripped 30+ per-paragraph header buttons, added debounced `selectionchange` selection pill, 1-tap `quickCreateVocabCardAction` (with Japanese furigana reading prompt + undo toast), focused bottom writing sheet with `useSyncExternalStore` local draft auto-save, and progressive-disclosure grading feedback.
  - Added reading duration estimates (`estimateReadingMinutes`) and a 6-item trilingual + analytical exam curated reading shelf (`CURATED_READINGS`).
- Executed live end-to-end Chrome verification on `https://margin-mu-pink.vercel.app` (confirming article creation, 1-tap AI vocab card, live Gemini 100/100 grading, `/review`, and `/archive`) and shipped **`v0.3.0` Ultra-Minimal Paper Edition**:
  - Removed stacked card boxes across `/today`, `/articles/[id]`, `/review`, and `/archive` in favor of a single composer sheet + quiet hairline dividers (`divide-y`).
  - Unboxed Reader paragraphs directly onto the warm paper canvas, converted selection actions and vocab confirmation toast to fixed floating pills (eliminating layout shift), auto-retired the floating bottom writing button once feedback is present, and flattened feedback to remove 4-layer nested boxes and duplicated user sentence strikethroughs.
  - Shortened CJK auto-derived fallback titles (`≤28` chars) so pasted Korean/Japanese prose renders as a crisp 1-line title.

## 2026-12-09

- Recorded [ADR 0006](./adr/0006-korean-only-writing-and-single-call-grading.md) and shipped **`v0.4.0` Fast Single-Call Grading, Korean-Only Writing & Mobile Polish**:
  - Fixed `SampleArticleButtons` (`src/app/today/sample-article-button.tsx`) where `loadingId` stayed non-null in Next.js Router Cache on back navigation (disabling all curated buttons) and mapped previously opened curated items to instant `<Link>` navigation (`읽음` / score badge) instead of inserting duplicate rows.
  - Simplified output composition strictly to Korean (`ko`), removing the trilingual output toggle from `ReaderWorkspace` so English/Japanese readings focus purely on comprehension and natural Korean expression.
  - Eliminated 2-call sequential Gemini grading latency: embedded static `referencePoints` across all 6 curated readings, added Next.js `after()` background rubric pre-warming on article creation, added `gradeOutputWithReference` single-call fallback, tightened output token budgets, and switched `503` responses to immediate model fall-through (`12s` timeout).
  - Replaced modal `"채점 중…"` waiting with an immediate sheet-close + inline paper progress view showing the user's submitted sentence and live grading stage captions, plus one-tap inline retry on error.
  - Updated all mobile `<input>` and `<textarea>` elements to `16px` (`text-base sm:text-sm` / `sm:text-xs`) to stop iOS Safari auto-zoom when tapping `한 줄 핵심 적기` or `여백 메모`.
- Shipped **`v0.5.0` JLPT N1 Grammar, Expression & Vocabulary Analyzer** for Japanese (`ja`) articles:
  - Added `JapaneseStudySchema` and `formatJapaneseStudyCard` (`src/domain/japanese-study.ts`), pre-populating curated Japanese readings (`ja-margin-reading`, `ja-soseki-individual`) and persisting AI-generated `jaStudy` inside `margin.articles.reference_points` (`jsonb`) with zero database migration.
  - Implemented `analyzeJapaneseStudy` in `GeminiProvider` and `MockProvider`, plus `analyzeJapaneseArticleAction` and deduplicated bulk/single `saveJapaneseStudyCardsAction`.
  - Added a calm hairline N1 study section (`전체 · 문법 · 표현 · 어휘` tabs, `+ 단어장` with Undo toast, and `미저장 N개 모두 담기`) inside `ReaderWorkspace` strictly when `article.language === "ja"`.

## 2026-12-13

- Discussed whether tracking reading time fits Margin's comprehension-first philosophy: an always-visible clock encourages rushing, so the chosen form is an opt-in stopwatch the reader starts themselves, with results shown only on the reader header after saving and on `/archive`.
- Found that `margin.sessions.duration_sec` from the concept doc was never created in the live schema; stored logs in `articles.reference_points.readingLogs` instead to ship without a production migration ([ADR 0007](./adr/0007-optional-self-timed-reading-logs.md)).
- Shipped **`v0.6.0`**: `ReadingTimer`, `recordReadingTimeAction`, `countReadingUnits`, `summarizeReadingSpeed`, and the `/archive` `읽기 속도` section, with 3 new unit tests (23/23 passing).
- Diagnosed odd Japanese line breaks in the reader: not a paste problem (`splitParagraphs` already joins wrapped lines) but the global Korean `word-break: keep-all` applied to Japanese. Fixed with `:lang(ja)` rules.
- Rejected scraping Naver's dictionary for JLPT levels (no public API, terms, opaque entry ids); added `사전 ↗` search links instead and recorded open-data stars as an Open Decision.
- Shipped **`v0.7.0`**: AI topic + Korean headline archive labels with batched backfill, readable `이해/표현` scores and reading time in the archive list (27/27 tests passing) ([ADR 0008](./adr/0008-ai-archive-labels-and-dictionary-links.md)).
- Fixed the reader hiding the one-line thesis after a full summary was graded (only the newest output was rendered); shipped **`v0.7.1`** with per-track feedback blocks.
- Investigated "AI 단어장 does nothing" via Vercel runtime logs: one `Failed to find Server Action` warning from a tab opened before the `v0.7.1` deploy, plus no surfaced error. Added the `safe()` action wrapper and a fixed reader error toast.
- Shipped **`v0.8.0`**: cross-article vocabulary de-duplication (front or kana-reading match), `+ 예문` to add a new context sentence to an existing card, and AI 단어장 skipping Gemini for words already in the deck (30/30 tests).
- Shipped **`v0.8.1`**: article length (`N자` / `N단어`, same unit as reading logs) in the reader header and archive rows.

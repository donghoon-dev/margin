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

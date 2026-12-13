# 0007. Optional Self-Timed Reading Logs Stored per Article

- **Date**: 2026-12-13
- **Category**: Engineering & Product
- **Status**: Accepted

## Context

The creator wants to time their own readings and later see whether they are getting faster, especially on English and Japanese passages. Margin trains comprehension, not speed, so an always-on visible clock risks pushing the reader to rush, skip margin notes, and avoid re-reading. The conceptual data model in `docs/product/concept.md` lists `margin.sessions.duration_sec`, but the live schema (`supabase/migrations/0001_margin_init.sql`) never created that column, and `sessions.activity_kind` only allows `read_grade | srs_review`.

## Options Considered

1. **Automatic background timing (active-time detection via `visibilitychange`/idle)**:
   - *Pros*: Complete, unbiased data with zero effort.
   - *Cons*: Not what the user asked for; harder to get right (idle detection, re-reads); feels like surveillance.
2. **Opt-in stopwatch + new `margin.sessions` columns via migration `0002`**:
   - *Pros*: Relationally clean; easy SQL aggregation later.
   - *Cons*: Requires a manual production migration on the shared `hankkeut` Supabase project plus a PostgREST schema reload before the feature works; code deployed before the migration would fail on insert.
3. **Opt-in stopwatch + logs in `articles.reference_points.readingLogs` jsonb (Chosen)**:
   - *Pros*: Zero migration and immediate deploy, following the `jaStudy` precedent from `v0.5.0`; all existing `reference_points` writers already merge (`{ ...existing, ... }`) so nothing overwrites the logs; reading units are frozen per log so later typo edits never rewrite past speeds.
   - *Cons*: Aggregation happens in app code over loaded articles (archive loads the latest 100); a read-modify-write race with the `after()` rubric pre-warm could drop a log in theory (pre-warm finishes within seconds of creation, long before a timed reading ends); `reference_points` now holds more than the rubric.

## Decision

Adopt **Option 3**:
- `ReadingTimer` (`src/app/articles/[id]/reading-timer.tsx`) shows a quiet `시간 재기` link in the reader header. It never starts on its own. Once started, a small fixed pill shows the clock with `멈춤/계속`, `다 읽음` and a two-tap `✕` discard. Timer state lives in `localStorage` (`margin:reading-timer:v1:<articleId>`) so a mobile tab reload keeps it running.
- `recordReadingTimeAction` accepts 5 s to 6 h, counts units server-side (`countReadingUnits`: words for `en`, non-whitespace characters for `ko`/`ja`), and appends `{ seconds, units, recordedAt }` to `reference_points.readingLogs` (max 50 per article).
- `/archive` shows a `읽기 속도` section per language: time-weighted average units per minute, session count, total minutes, earliest-vs-latest window comparison (up to 3 sessions per window, never overlapping) and a sparkline of the last 16 sessions (`summarizeReadingSpeed` in `src/domain/stats.ts`).

## Consequences

- Speed is only comparable within one language; mixed difficulty across passages adds noise, so trends need many sessions to mean much.
- Timed readings do not create `margin.sessions` rows and therefore do not count toward the streak.
- If richer analysis is needed later (per-difficulty, correlation with comprehension score), migrate the jsonb logs into a dedicated table; the raw `{ seconds, units, recordedAt }` entries are kept for that purpose.

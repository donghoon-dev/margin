# 0008. AI Archive Labels and Naver Dictionary Search Links

- **Date**: 2026-12-13
- **Category**: Engineering & Product
- **Status**: Accepted

## Context

1. `/archive` listed Japanese news articles by auto-derived titles (the first sentence truncated) and bare `53 · 50` scores, so it was hard to tell what an article was about or what the numbers meant.
2. The creator wanted JLPT level and importance (stars) on N1 study items. Naver's Japanese-Korean dictionary shows both, but Naver offers no public Japanese dictionary API. Its entry URLs use opaque internal ids, and its definitions are licensed publisher content (민중서림).

## Options Considered

### Archive labels
1. **Manual tags/titles by the user**: precise, but adds friction to every ingest.
2. **AI topic + Korean headline in new columns (migration)**: clean, but needs a production migration on the shared Supabase project.
3. **AI topic + Korean headline in `articles.reference_points.label` (Chosen)**: same zero-migration pattern as `jaStudy` and `readingLogs` ([ADR 0007](./0007-optional-self-timed-reading-logs.md)). New articles are labeled in `after()`; existing ones are backfilled in batches of 12 (one Gemini call each) when `/archive` is opened.

### JLPT level / importance
1. **Scrape Naver's internal dictionary JSON**: violates its terms, breaks without notice, and may be blocked from Vercel IPs. Rejected.
2. **Link each N1 study item to Naver's dictionary search (`https://ja.dict.naver.com/#/search?query=…`) (Chosen for now)**: zero cost and risk; the reader sees Naver's JLPT level and stars one tap later.
3. **Bundle open data (community JLPT lists + JMdict newspaper-frequency tags) for in-app level badges and 0–3 stars**: deferred; needs a license and data-size review (see Open Decisions in `docs/status.md`).

## Decision

- `labelArticles` on `MarginAIProvider` returns `{ id, topic, headlineKo }` per article. `topic` is one of the fixed `ARTICLE_TOPICS` (Korean categories such as `시사·사회`, `경제`, `환경`). `headlineKo` is a 12–28 character Korean title. `labelArticleRows` re-reads `reference_points` right before each write and merges, so other keys are never lost.
- On new articles, labeling runs after the reference pre-warm in the same `after()` callback, so the two merges never interleave.
- `/archive` shows the topic, the Korean headline (for non-Korean articles), the last timed reading or the estimate, and labeled `이해 N / 표현 N` scores colored by tier. Search also matches the topic and the headline.
- N1 study items get a `사전 ↗` link to Naver dictionary search; grammar placeholders (`〜`) are stripped from the query.

## Consequences

- Topic and headline are AI judgments and may occasionally be off; they are display-only and cheap to regenerate by deleting `reference_points.label`.
- The grading persist path still merges a `reference_points` snapshot read before its Gemini call, so in rare races it can drop a label. The archive backfill re-labels any article without one, so this heals itself.
- JLPT level and stars are not shown in-app until option 3 is decided.

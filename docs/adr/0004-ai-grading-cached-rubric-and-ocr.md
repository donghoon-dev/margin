# 0004. Cached Per-Article Reference Rubric, Dual-Axis Scoring, and Separate Thesis/Summary Tracks

- **Date**: 2026-12-07
- **Category**: Engineering & Product
- **Status**: Accepted

## Context

Unconstrained LLM grading of free-form summaries suffers from three failure modes:
1. **Score drift & leniency**: Re-grading or retrying an article yields inconsistent scores unless anchored to a fixed reference checklist.
2. **Conflating reading comprehension with foreign-language fluency**: When summarizing an English or Japanese article in a foreign language, a single holistic score hides whether the user misunderstood the passage or merely lacked natural phrasing.
3. **Penalizing the busy-day minimum unit**: Margin's habit-survival rule allows a **1-line core thesis (`한 줄 핵심`)** on busy days. Grading a 1-sentence thesis against a 3–5 sentence summary rubric artificially depresses scores and pollutes longitudinal trend charts.

## Options Considered

1. **Single-pass ad-hoc LLM grading with one combined rubric**:
   - *Pros*: Simplest prompt.
   - *Cons*: High score variance on retries, conflates comprehension with grammar, and punishes 1-line busy-day outputs.
2. **Cached per-article `reference_points` + Dual-Axis Scoring (Comprehension vs. Expression) + Distinct `thesis` / `summary` tracks (Chosen)**:
   - *Pros*:
     - Extracting and caching `reference_points` (central thesis + 3–5 key supporting claims) once on `margin.articles` guarantees deterministic rubric criteria across retries and allows official CSAT/LEET answer keys to plug into the exact same column.
     - Scoring **Comprehension (`내용 이해`)** and **Expression (`언어 표현`)** separately pinpoints the user's true bottleneck across `ko`/`en`/`ja` pairs.
     - Separating `thesis` (judged on central claim precision & conciseness) from `summary` (judged on central claim + supporting claim coverage, accuracy, and conciseness) protects streak sustainability without distorting score trends.
   - *Cons*: Requires one lightweight reference-extraction pass (or lazy extraction cached on first grade) per article.

## Decision

Adopt **Option 2**, reusing `staple`'s resilient server-only AI adapter architecture (`src/ai/`):
- **Provider Abstraction**: `MarginAIProvider` (`extractOcrText`, `extractReferencePoints`, `gradeOutput`) backed by `GeminiProvider` (REST, model fallback list `gemini-3.5-flash-lite,gemini-3.5-flash,gemini-3.8-flash`, 1s retry on 429/503, 20s timeout, lean constrained JSON schemas + strict Zod validation) and an offline deterministic `MockProvider`.
- **Cached Reference Rubric**: Store `reference_points` on `margin.articles` (never shown to the user before their first submission!). If `reference_points` is null when grading starts, generate and persist it once, then grade against it.
- **Dual-Axis Scores & Track Separation**:
  - Store `output_type` (`thesis` | `summary`) on `margin.outputs`.
  - Grade Comprehension criteria (1–5) and Expression criteria (1–5) independently, normalizing or displaying per-axis scores clearly alongside missed points, Korean coaching feedback (`coaching_ko`), and target-language rewrite suggestions (`rewrites`).

## Consequences

- Retrying a summary after reading feedback compares the new attempt against the exact same `reference_points`, making score improvement trustworthy.
- Weekend CSAT/LEET passages require no special-case grading engine—official commentary simply populates `reference_points`.

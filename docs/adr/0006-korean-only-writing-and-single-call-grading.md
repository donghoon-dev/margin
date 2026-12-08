# 0006. Korean-Only Output Composition and Single-Call Critical-Path Grading

- **Date**: 2026-12-09
- **Category**: Engineering & Product
- **Status**: Accepted (refines [ADR 0002](./0002-nextjs-pwa-korean-ui-on-vercel.md) and [ADR 0004](./0004-ai-grading-cached-rubric-and-ocr.md))

## Context

Real daily dogfooding on `v0.3.0` surfaced two friction points in the reading-to-grading loop:

1. **Foreign-language writing friction**: Defaulting `outputLanguage` to the source article's language (`en` or `ja`) and presenting a `[한국어 | 영어 | 일본어]` toggle inside the writing sheet turned foreign-language reading sessions into an unintended foreign-composition exam. In practice, the reader wants to read Korean, English, and Japanese texts (and capture foreign SRS vocabulary cards), then synthesize what they understood clearly in Korean (`ko`).
2. **15–30s first-grade latency**: Under [ADR 0004](./0004-ai-grading-cached-rubric-and-ocr.md), grading an article whose `reference_points` was still `null` ran two sequential Gemini calls (`extractReferencePoints` → `gradeOutput`). On Google AI Studio's free tier, firing Call #2 immediately after Call #1 frequently triggered rate-limit retries or fallback to heavier models, stretching perceived wait times to 15–30 seconds while trapping the user inside a modal `"채점 중…"` button.

## Options Considered

1. **Keep trilingual output selector + two-call lazy rubric extraction**:
   - *Pros*: Preserves foreign-language composition UI.
   - *Cons*: Adds daily cognitive & UI friction on English/Japanese readings and keeps worst-case grading latency at 15–30 seconds on uncached articles.
2. **Korean-only output composition (`ko`) + Background `after()` rubric pre-warm + Single-call combined fallback + Optimistic inline grading UI (Chosen)**:
   - *Pros*:
     - Removes the writing-language toggle completely; reading and SRS remain trilingual (`ko`/`en`/`ja`), while summaries/theses are always written in crisp Korean (evaluating Comprehension vs. Korean clarity/non-translationese Expression).
     - Pre-populates `reference_points` statically on all 6 curated readings (`0ms`), pre-warms `reference_points` asynchronously via Next.js `after()` when a custom article is created (while the user spends 1–3 minutes reading), and falls back to a single combined `gradeOutputWithReference` call if `reference_points` is still `null` at submit time—guaranteeing **at most one Gemini HTTP round-trip** on every submission.
     - Closing the writing sheet immediately on submit and showing the user's pinned sentence with live inline status steps eliminates modal lockup.
   - *Cons*: Foreign-language composition (`en`/`ja` output) is no longer exposed in the UI (though `margin.outputs.output_language` remains intact in PostgreSQL so no schema migration is required and future re-introduction stays non-breaking).

## Decision

Adopt **Option 2**:
- Fix user output composition in `ReaderWorkspace` and `submitOutputAndGradeAction` to Korean (`outputLanguage = "ko"`), removing the output language selector from the writing sheet.
- Guarantee single-LLM-call critical-path grading via static `referencePoints` on `CURATED_READINGS`, background `after()` extraction in `createArticleAction`, `gradeOutputWithReference` single-request fallback, concise output token limits (`rewrites` max 1, `strengthsKo`/`missedPointsKo` max 2, `coachingKo` ≤2 sentences), and immediate `503` model fall-through (`12s` per-model timeout).
- Close the writing sheet immediately upon submission and render optimistic inline grading progress directly in the feedback section.

## Consequences

- First-time grading on curated and pre-warmed articles drops from 2 sequential LLM calls (~15–30s) to 1 lean call (~2–4s), and even instant submissions never exceed 1 LLM call.
- Zero database migration required; existing historical `en`/`ja` outputs remain valid rows in `margin.outputs`.

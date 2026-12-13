# Architecture & Product Decision Records (`docs/adr/`)

Both engineering architecture choices and product/domain trade-offs are recorded here in English so any future AI session or human reader understands *why* Margin is shaped the way it is.

## Conventions

- File naming: `NNNN-short-kebab-title.md` (monotonically increasing).
- Never delete reversed decisions; mark the old record `Superseded by NNNN-...` and add a new ADR.
- Categories: `Engineering`, `Product`, or `Engineering & Product`.

## Index

| ID | Title | Category | Status |
| --- | --- | --- | --- |
| [0001](./0001-documentation-first-handoff.md) | Documentation-First Workflow and Zero-Context-Loss Handoff | Engineering & Product | Accepted |
| [0002](./0002-nextjs-pwa-korean-ui-on-vercel.md) | Mobile-First Next.js PWA on Vercel (`icn1`) with Korean-Only UI | Engineering & Product | Accepted |
| [0003](./0003-shared-supabase-isolated-margin-schema.md) | Co-Host in `hankkeut` Supabase Project via Isolated `margin` Schema and Zero Image Storage | Engineering & Product | Accepted |
| [0004](./0004-ai-grading-cached-rubric-and-ocr.md) | Cached Per-Article Reference Rubric, Dual-Axis Scoring, and Separate Thesis/Summary Tracks | Engineering & Product | Accepted |
| [0005](./0005-in-app-srs-and-quote-anchored-annotations.md) | Self-Contained In-App SRS and Paragraph + Quote-Anchored Margin Annotations | Engineering & Product | Accepted |
| [0006](./0006-korean-only-writing-and-single-call-grading.md) | Korean-Only Output Composition and Single-Call Critical-Path Grading | Engineering & Product | Accepted |
| [0007](./0007-optional-self-timed-reading-logs.md) | Optional Self-Timed Reading Logs Stored per Article | Engineering & Product | Accepted |
| [0008](./0008-ai-archive-labels-and-dictionary-links.md) | AI Archive Labels and Naver Dictionary Search Links | Engineering & Product | Accepted |

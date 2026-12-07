# 0005. Self-Contained In-App SRS and Paragraph + Quote-Anchored Margin Annotations

- **Date**: 2026-12-07
- **Category**: Engineering & Product
- **Status**: Accepted

## Context

Two daily UX decisions directly determine whether Margin feels frictionless:
1. **Vocabulary / Expression / Concept Retention**: Exporting TSV/APKG files and switching into external Anki adds context-switching friction, especially on mobile PWA. The creator explicitly prefers finishing reading, writing, and card reviews inside one app.
2. **Inline Margin Notes (`annotations`) Durability**: Articles ingested via OCR or URL extraction often contain minor typos that the user edits while reading. Traditional character-offset ranges (`startOffset..endOffset` across the whole document) shift and corrupt every downstream highlight as soon as a single character is edited.

## Options Considered

### SRS Workflow
1. **Built-in in-app SRS (`margin.cards`) with lightweight SM-2 / FSRS-style scheduling (Chosen)**:
   - *Pros*: Zero context switching; one tap in the reader creates a card pre-filled with its original `context_sentence` and `article_id` link; smoothly extends from self-rated `word` / `expression` cards in Phase 1 to AI-graded `concept` explanation cards in Phase 2.
   - *Cons*: Adds a compact review screen (`오늘의 복습`) and interval scheduler in MVP.
2. **Anki export only**:
   - *Rejected*: Forces manual export/import rituals that break mobile PWA convenience.

### Annotation Anchoring
1. **Paragraph index + exact `quote_text` + short `prefix_text` / `suffix_text` context anchor (Chosen)**:
   - *Pros*: Modeled after W3C Web Annotation `TextQuoteSelector`. Editing a typo elsewhere in the article—or even elsewhere in the same paragraph—leaves every highlight intact; fallback matching within `paragraph_index` gracefully degrades to a paragraph-level margin note if the quoted span itself is heavily rewritten.
   - *Cons*: Slightly richer anchor payload than two integers.
2. **Raw document character offsets (`start..end`)**:
   - *Rejected*: Brittle under any post-OCR text edit or whitespace normalization.

## Decision

Adopt **built-in in-app SRS** and **paragraph + quote-anchored annotations**:
- Store articles as `paragraphs: string[]` (`jsonb`) normalized at ingestion time.
- Anchor `margin.annotations` using `(paragraph_index, quote_text, prefix_text, suffix_text)` alongside `kind` (`thought` | `question` | `counter`) and `note`.
- Implement a pure, unit-tested SM-2 scheduler (`Again / Hard / Good / Easy`) over `margin.cards` (`due_at`, `interval_days`, `ease_factor`, `reps`, `lapses`) so daily reading and card review live in one self-contained app.

## Consequences

- Margin operates as a complete standalone daily habit loop (`오늘의 읽기` + `오늘의 복습`) on mobile and desktop.
- Pure scheduling and quote-matching logic live in `src/domain/` with full Vitest unit test coverage.

# Product Concept & Specification

## 1. Vision & Philosophy

> *"If Anki trains memory, Margin trains comprehension, critical thought, and active expression."*

**Margin** (`margin`) is a personal daily reading, thinking, trilingual writing (`ko` / `en` / `ja`), and spaced-repetition (SRS) web app. Tagline: **"읽고, 적고, 내 것으로."** (*Read, annotate, make it yours.*)

Adult crystallized intelligence (vocabulary, background knowledge, reading comprehension) continues growing for decades through reading—but logical reasoning and active expression plateau with passive input alone. Margin applies the three habit principles validated by passing JLPT N2 with Anki alone to active reading and writing:

1. **Short Daily Minimum**: Completing a busy day's minimum unit (*read + write a one-line thesis*) takes 10–15 minutes so the streak survives busy weekdays.
2. **Immediate Structured Feedback**: AI grades outputs against a cached article-specific rubric immediately after submission, separating comprehension from language expression.
3. **Quantified Progress**: Scores, streaks, SRS mastery, and accumulated thoughts become visible longitudinal data.

Crucially, **Margin is the exact inverse of passive AI summarizers**: AI never summarizes an article *for* the user upfront. The user thinks and writes first; AI evaluates, challenges, and coaches.

---

## 2. Target User & Language Scope

- **Primary User**: Built for daily personal use by the creator across mobile (PWA) and desktop, with multi-user-ready isolation (`user_id` + RLS) from Day 1.
- **UI/UX & Feedback Language**: **Korean-only (`ko`)** in polite editorial style (`해요체`). No multi-locale UI dictionaries or `[lang]` route prefixes ([ADR 0002](../adr/0002-nextjs-pwa-korean-ui-on-vercel.md)).
- **Content & Output Languages ([ADR 0006](../adr/0006-korean-only-writing-and-single-call-grading.md))**: Source articles and SRS vocabulary cards support **Korean (`ko`)**, **English (`en`)**, and **Japanese (`ja`)**, while user summaries and theses are written strictly in **Korean (`ko`)** so every reading session focuses on comprehension and crisp native-language synthesis without foreign-composition friction.

---

## 3. Six-Step Core Learning Loop

A single article moves through up to six stages. **The daily minimum unit is Read + 1-Line Thesis**; deeper outputs are optional expansions.

1. **Ingest (`수집`)**:
   - **URL Extraction**: Paste or share an article URL to extract clean body text automatically (`@mozilla/readability` / server parser).
   - **Direct Paste**: Paste raw text (newsletters, columns, exam passages) with automatic language detection (`ko` / `en` / `ja`).
   - **Ephemeral Screenshot / Book Photo OCR**: Downscale photo client-side (`≤1280px` JPEG), extract text + detected language via Gemini multimodal OCR, let the user tweak typos, and **discard the image immediately** (zero image storage; [ADR 0003](../adr/0003-shared-supabase-isolated-margin-schema.md)).
2. **Read & Annotate (`읽기`)**:
   - Clean editorial reader segmented into numbered paragraphs.
   - Highlight passages and attach inline margin notes categorized as **Thought (`생각`)**, **Question (`의문`)**, or **Counterargument (`반론`)**, anchored by paragraph index + exact quote + short context prefix/suffix so typo edits never break highlights ([ADR 0005](../adr/0005-in-app-srs-and-quote-anchored-annotations.md)).
   - Select unfamiliar words or strong expressions directly in the reader to save as in-app SRS cards with their source sentence.
   - On **Japanese (`ja`) articles**, run a 1-tap **JLPT N1 Study Breakdown (`N1 문법 · 상용 표현 · 어휘 분석`)** that extracts advanced literary/expository grammar patterns, high-frequency collocations, and N1 kanji vocabulary (with hiragana readings, Korean explanations, and bilingual example sentences), cached inside `margin.articles.reference_points.jaStudy` and savable individually or in bulk into `margin.cards`.
3. **Output (`출력`)**:
   - Write in Korean (`ko`) across two tracks ([ADR 0004](../adr/0004-ai-grading-cached-rubric-and-ocr.md), [ADR 0006](../adr/0006-korean-only-writing-and-single-call-grading.md)):
     - **`한 줄 핵심` (`thesis`)**: Busy-day minimum unit (1 sentence capturing the author's central claim).
     - **`전체 요약` (`summary`)**: Standard 3–5 sentence structured summary covering main claim and key supporting premises.
   - *Phase 2+ expansions*: Argument decomposition (`claim / evidence / hidden premise / weak link`), counterargument writing, and spoken summary (STT).
4. **Feedback (`피드백`)**:
   - Graded against a cached per-article reference rubric (`reference_points`) on two independent axes:
     - **Comprehension (`내용 이해`)**: Core coverage, accuracy (no distortion), and conciseness (1–5 scale per criterion).
     - **Expression (`언어 표현`)**: Grammar, vocabulary precision, and naturalness in the chosen writing language, accompanied by concrete rewrite suggestions.
   - Explanation prose is always delivered in Korean (`ko`), while corrected rewrite examples match the user's chosen output language.
5. **Review (`복습` — Built-In SRS)**:
   - Self-contained SRS queue inside Margin ([ADR 0005](../adr/0005-in-app-srs-and-quote-anchored-annotations.md)) covering:
     - **Word (`단어`)** & **Expression (`표현`)** cards (self-rated recall with original context sentence and source link).
     - **Concept (`개념`)** cards (*Phase 2*: explain in your own words → AI grades conceptual accuracy).
6. **Archive (`기록`)**:
   - Full searchable history of articles read, margin notes, outputs, rubric score trends (tracked separately for `thesis` vs. `summary`), and SRS retention.
   - *Phase 3+*: Weekly synthesis essay weaving that week's readings and margin notes into one original piece.

---

## 4. Source Content Strategy

Margin does not bundle licensed commercial articles; the user brings high-signal texts and Margin turns them into structured training:

- **Weekday Mainstream**: Curated columns, tech/essay blogs, newsletters (URL / paste), and physical book pages (ephemeral photo OCR).
- **Weekend Comprehension Benchmark**: Korean CSAT (`수능 국어 독서 평가원 기출`) non-fiction passages (~10 min/passage), storing official answer keys/explanations in `reference_points` as ground-truth grading anchors.
- **Weekend Logic Progression**: LEET (`언어이해·추리논증`) and PSAT (`언어논리`) passages once CSAT passages feel routine.
- **Public-Domain Feeds**: Korean (`공유마당`, `한국고전번역원`, `정책브리핑`) and Japanese (`Aozora Bunko / 青空文庫` for JLPT N1 literary/essay reading).

---

## 5. Phased Roadmap

### Phase 1 — MVP & Minimal Editorial UX (`v0.1.0`–`v0.2.0`, Shipped)
- Google Sign-In (`hankkeut` Supabase project, isolated `margin` Postgres schema).
- Zero-form `MagicIngestBox` directly on `/today` + PWA Web Share Target (`/ingest`): URL text extraction, raw text paste, ephemeral screenshot/photo OCR, auto language detection (`ko`/`en`/`ja`), reading-time estimation, and a 6-item curated trilingual/exam reading shelf.
- Distraction-free 3-tab navigation (`오늘 · 복습 · 서재`) and book-like Reader: Quote-anchored highlights + selection pill (`여백 메모` & 1-tap `AI 단어장` with Japanese furigana reading and undo toast).
- Focused bottom writing sheet with `localStorage` draft auto-save: `thesis` (1-line) and `summary` (full) tracks in `ko`/`en`/`ja`, cached per-article `reference_points`, separated Comprehension vs. Expression rubric scores, and progressive-disclosure feedback.
- Built-in SRS review queue (`오늘의 복습`) and `서재` archive with longitudinal score trends.

### Phase 2 — Critical Thinking & Exam Mode
- Argument decomposition (`주장 / 근거 / 숨은 전제 / 약한 고리`) compared against AI structural breakdown.
- Counterargument sparring (AI defends author's thesis, then generates a logical fallacy/strength report).
- AI-graded Concept SRS cards ("explain in your own words").
- Exam passage mode (registering official CSAT/LEET commentary directly as `reference_points`).

### Phase 3 — Expression Expansion
- Spoken summary (`말로 요약하기`: audio capture → STT → trilingual rubric grading).
- Weekly synthesis essay (`주간 종합 글`) pulling the week's articles and margin notes side-by-side.
- Register shifting (`문체 전환`: rewrite the same point for an executive report vs. a casual peer).

### Phase 4 — Connected Thought Archive
- Full-text & tag graph search showing how personal views on a topic evolved over months.
- PWA Web Share Target, browser extension, and curated RSS inbox for near-zero ingestion friction.

---

## 6. Non-Goals

- **No Passive AI Auto-Summary Before Writing**: Never reveal the AI reference summary before the user submits their own attempt.
- **No Multi-Locale UI Overhead**: Keep UI chrome strictly Korean (`ko`) until there is a real external need.
- **No Raw Image Archiving**: Do not store book photos or screenshots in cloud storage after text extraction.
- **No Interpersonal / Listening Scope**: Listening comprehension and live human empathy/conversation remain outside Margin's scope.

---

## 7. Conceptual Data Model (Schema `margin`)

| Table | Key Columns |
| --- | --- |
| `margin.articles` | `id (uuid PK)`, `user_id (uuid → auth.users)`, `title`, `source_type (url\|paste\|ocr\|exam)`, `source_url`, `source_label`, `language (ko\|en\|ja)`, `paragraphs (jsonb: string[])`, `tags (text[])`, `reference_points (jsonb nullable: key claims, model summary, or official exam commentary; also holds `jaStudy`, self-timed `readingLogs` per ADR 0007, and the archive `label` (`topic`, `headlineKo`) per ADR 0008)`, `archived_at`, `created_at`, `updated_at` |
| `margin.annotations` | `id (uuid PK)`, `user_id`, `article_id (FK)`, `paragraph_index (int)`, `quote_text`, `prefix_text`, `suffix_text`, `kind (thought\|question\|counter)`, `note`, `created_at`, `updated_at` |
| `margin.outputs` | `id (uuid PK)`, `user_id`, `article_id (FK)`, `output_type (thesis\|summary\|decomposition\|counter\|speech)`, `output_language (ko\|en\|ja)`, `content`, `created_at` |
| `margin.feedbacks` | `id (uuid PK)`, `user_id`, `output_id (FK unique)`, `comprehension_score (int)`, `expression_score (int)`, `rubric_breakdown (jsonb)`, `strengths (jsonb)`, `missed_points (jsonb)`, `rewrites (jsonb)`, `coaching_ko (text)`, `model_version (text)`, `created_at` |
| `margin.cards` | `id (uuid PK)`, `user_id`, `article_id (FK nullable)`, `card_type (word\|expression\|concept)`, `language (ko\|en\|ja)`, `front_text`, `back_text`, `context_sentence`, `due_at (timestamptz)`, `interval_days (real)`, `ease_factor (real)`, `reps (int)`, `lapses (int)`, `last_reviewed_at`, `created_at` |
| `margin.sessions` | `id (uuid PK)`, `user_id`, `local_date (date)`, `article_id (FK nullable)`, `activity_kind (read_grade\|srs_review)`, `completed_steps (text[])` (`duration_sec` was planned but never created; reading time lives in `articles.reference_points.readingLogs`, ADR 0007), `created_at` |

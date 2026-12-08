# Margin — Project Rules (All AI Tools)

Project-specific context and engineering rules for **Margin** (`margin`).
`CLAUDE.md` simply points here.

## 1. Shared Workspace Rules (Mandatory First Read)

Read **[../AGENTS.md](../AGENTS.md)** (`/Users/a1234/workspace/AGENTS.md`) first for workspace-wide rules on repository self-containment, documentation-first commits, ADR governance, secret hygiene, and commit conventions.

> **Standalone Clone Fallback**: If `../AGENTS.md` is not present (e.g., cloned standalone in CI or a cloud environment), strictly follow these rules:
> 1. Read `docs/status.md` first, then `docs/README.md` and `docs/adr/README.md`.
> 2. Update `docs/` (`status.md`, `journal.md`, specs, and `docs/adr/` for technical or product/business decisions) **in the same commit** as code changes.
> 3. Escalate non-trivial backend/security/cost decisions to the user with options + recommendation (`docs/status.md` → Open Decisions).
> 4. Never commit secrets/API keys. Commit autonomously in small logical units at natural checkpoints (ask before pushing). Concise imperative English commit subject; **no** `Co-Authored-By` or AI footers.

---

## 2. Quick Start & Onboarding Order

Before making changes in any session, read in order:
1. `docs/status.md` — Current state, attempted dead-ends to avoid, open decisions, and next exact step
2. `docs/README.md` — Static documentation and architecture index
3. Recent git history (`git status` & `git log -n 5 --oneline`)

---

## 3. Margin Domain & Architecture Rules

- **What This Is**: A personal daily trilingual reading (`ko` / `en` / `ja`), critical-thinking, Korean summary/thesis writing (`ko`), and built-in spaced-repetition (SRS) web app. Tagline: **"읽고, 적고, 내 것으로."** (*Read, annotate, make it yours.*)
- **Core Philosophy**:
  > *"If Anki trains memory, Margin trains comprehension, critical thought, and active expression."*
  - Margin **never** summarizes articles passively in place of the reader. The user reads, highlights, writes inline margin notes, and produces a Korean output (`thesis` one-liner on busy days, `summary` on normal days). AI acts strictly as a rubric-anchored grader, coach, and OCR extractor.
- **Target Audience & Judgment Criterion**: Built primarily for daily personal use by the creator, architected from Day 1 with `user_id` + PostgreSQL RLS isolation. Every UX choice is judged by **"Do I want to open and finish a session every day with minimal friction?"**
- **Language Policy**:
  - **Repository Docs, Code & Commits**: English.
  - **UI/UX & AI Feedback Explanations**: **Korean-only (`ko`)**, polite editorial tone (`해요체`, `word-break: keep-all`, no gamey slang). No i18n routing (`[lang]`) or multi-locale UI dictionaries.
  - **Training Content & Outputs ([ADR 0006](docs/adr/0006-korean-only-writing-and-single-call-grading.md))**: Source articles and SRS vocabulary cards support Korean (`ko`), English (`en`), and Japanese (`ja`), while user outputs (`thesis` / `summary`) are composed strictly in Korean (`ko`), scoring **Comprehension (내용 이해)** separately from **Expression (문장 표현: 한국어 명료성·비번역투)**.
- **Backend & Storage Invariants**:
  - **Stack**: Next.js (App Router PWA) on Vercel (`icn1` Seoul) + Supabase (`@supabase/ssr`, Google Sign-In required) + server-only Gemini REST adapter with Zod schema validation and offline `MockProvider`.
  - **Shared Supabase Isolation ([ADR 0003](docs/adr/0003-shared-supabase-isolated-margin-schema.md))**: Co-hosted inside `hankkeut`'s Supabase project under the dedicated PostgreSQL schema **`margin`** (`db: { schema: "margin" }`). Never create or modify tables in `public`.
  - **Zero Image Storage**: Screenshot/book-photo OCR is **ephemeral** (client downscale → Gemini multimodal text + language extraction → user review → discard image). Zero Supabase Storage buckets are used.
  - **Zero Secret Keys**: The app uses only `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and server-only `GEMINI_API_KEY`. Never place `sb_secret_`, `service_role`, or DB passwords in code, `.env.local`, or Vercel.
  - **Self-Contained SRS ([ADR 0005](docs/adr/0005-in-app-srs-and-quote-anchored-annotations.md))**: All vocabulary, expression, and concept card reviews run directly inside Margin.

---

## 4. Verification Commands

Once the Next.js scaffold is initialized, run before every code commit:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

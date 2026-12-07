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

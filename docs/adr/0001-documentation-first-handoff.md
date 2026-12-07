# 0001. Documentation-First Workflow and Zero-Context-Loss Handoff

- **Date**: 2026-12-07
- **Category**: Engineering & Product
- **Status**: Accepted

## Context

Development on Margin moves across multiple AI coding agents (Antigravity, Claude Code, Codex, Cursor), sessions, and laptops. Relying on chat transcripts or agent-local memory leads to lost architectural context whenever a session resets or quotas run out.

## Options Considered

1. **Rely on chat transcripts and informal notes**: Zero upfront overhead, but loses critical decisions (e.g., why `margin` shares a Supabase project via custom schema, or why photos are discarded after OCR) across sessions.
2. **In-repository English documentation (`AGENTS.md`, `docs/status.md`, `docs/journal.md`, `docs/adr/`) governed by workspace-shared `../AGENTS.md`**: Every code, schema, prompt, or product change updates `docs/` in the exact same commit.

## Decision

Adopt **Option 2** in English, matching `Staple` and the global workspace standard (`/Users/a1234/workspace/AGENTS.md`), with a standalone fallback block inside `AGENTS.md` for CI or isolated clones.

## Consequences

- Any AI agent entering a cold session reconstructs full project state by reading `AGENTS.md` → `docs/status.md` → `docs/README.md`.
- Meaningful completed units are committed autonomously after verification passes, with zero AI attribution trailers.

# 0003. Co-Host in `hankkeut` Supabase Project via Isolated `margin` Schema and Zero Image Storage

- **Date**: 2026-12-07
- **Category**: Engineering & Product
- **Status**: Accepted

## Context

Supabase Free Tier restricts an account to two active projects, which are already occupied by `staple` and `hankkeut`. Margin needs authenticated multi-device persistence (`articles`, `annotations`, `outputs`, `feedbacks`, `cards`, `sessions`) with Row Level Security (RLS), while keeping fast iteration parity with `staple` and `hankkeut`.

## Options Considered

1. **Co-host inside `hankkeut`'s Seoul Supabase project using a dedicated PostgreSQL schema (`margin`) + ephemeral OCR (Chosen)**:
   - *Pros*:
     - `hankkeut` uses minimal text-only DB capacity (~0.4 MB/year) and **0 bytes of Storage**, whereas `staple` consumes Storage for garment photos and exposes `public.delete_my_account()` (which deletes `auth.users` and would cascade-wipe co-hosted user data).
     - Isolating all Margin tables inside `schema margin` (`db: { schema: "margin" }` in `@supabase/ssr`) prevents any table/RPC collision with `hankkeut`'s `public` schema and allows future migration via `pg_dump --schema=margin`.
     - Discarding book/screenshot photos right after Gemini multimodal OCR keeps Supabase Storage usage at **0 bytes**.
   - *Cons*: Shares `auth.users` and Google OAuth consent screen branding with `hankkeut`; requires adding `margin` to Supabase API *Exposed schemas* and adding Margin's Vercel URL to Supabase Auth *Redirect URLs*.
2. **Co-host inside `staple`'s Supabase project**:
   - *Rejected*: Higher Storage pressure and dangerous account-deletion blast radius from `staple`'s `public.delete_my_account()`.
3. **Table prefixing (`margin_*`) inside `hankkeut`'s `public` schema**:
   - *Rejected*: Pollutes `public` namespace, mixes migration responsibilities, and makes future project separation harder.
4. **Separate database provider (Neon Postgres + Drizzle + Auth.js)**:
   - *Rejected for MVP*: Requires placing database credentials and OAuth client secrets in Vercel env vars (breaking the zero-secret-key pattern) and rebuilding auth/RLS plumbing from scratch.

## Decision

Adopt **Option 1**:
- Share `hankkeut`'s Supabase project, placing every Margin table, enum, and RPC strictly inside PostgreSQL schema **`margin`**.
- Require **Google Sign-In via Supabase Auth** for all app routes (protecting server-side Gemini grading/OCR quota and simplifying cross-device sync).
- Explicitly revoke default `ALL` privileges on `margin` objects from `anon` and `authenticated`, grant `USAGE` on schema `margin` plus explicit CRUD privileges to `authenticated` only, and enforce `user_id = auth.uid()` RLS on every table.
- Maintain the **zero-secret-key invariant**: the app uses only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (plus server-only `GEMINI_API_KEY`).
- Treat screenshot/photo OCR as **strictly ephemeral**: downscale client-side (`≤1280px` JPEG), extract text + language in memory, and never persist images to Storage.

## Consequences

- Console setup requires three one-time steps in `hankkeut`'s Supabase dashboard:
  1. Run Margin's initial SQL migration creating `schema margin`, tables, grants, and RLS policies.
  2. Add `margin` under *Settings → Data API → Exposed schemas*.
  3. Add `https://<margin-domain>.vercel.app/**` and `http://localhost:3000/**` to *Authentication → URL Configuration → Redirect URLs* (keeping `hankkeut`'s `Site URL` intact and always passing explicit `redirectTo` during OAuth sign-in).

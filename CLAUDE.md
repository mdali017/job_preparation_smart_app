# CLAUDE.md — Project Guidelines & Architecture

> **Project:** `chakri-prep` — Bangladesh Job-Exam Preparation Web App (BCS, SI, Bank, etc.)  
> **UI Language:** Bangla first (`bn`), English second (`en`)  
> **Design System:** Academic Emerald Green (`THEME.md`) — Mobile-first, zero-CLS, Bangla-friendly typography

---

## Tech Stack

- **Frontend (`frontend/`):** Next.js (App Router), TypeScript (strict), Tailwind CSS, Redux Toolkit + RTK Query, `@supabase/ssr`, Vitest, Playwright.
- **Backend (`backend/`):** Modular TypeScript domain architecture (Express/Node + Zod), Supabase (Postgres, Auth, Storage, pgvector), Redis/Upstash cache & rate-limit abstraction, async background workers & scheduled jobs.
- **Database (`backend/supabase/`):** PostgreSQL with `pgvector`, Row Level Security (RLS) on every table, cursor/keyset pagination, pre-aggregated views/RPCs, and numbered SQL migrations.

---

## Folder Structure

- `frontend/` — Feature-based Next.js App Router application (`src/app/`, `src/features/<feature>/`, `src/components/`, `src/store/`, `src/lib/`, `src/types/database.types.ts`, `e2e/`).
- `backend/` — Modular domain API & workers (`src/modules/<module>/`, `src/core/`, `src/workers/`, `src/jobs/`, `supabase/migrations/`, `supabase/seed.sql`, `benchmark/`).
- `docs/` — Product requirements (`PRD.md`), deployment, cost, security review, and tester docs.
- `AGENTS.md` — Full workspace agent rules (UI/Theme, folder structure, high-scale 100K–1M user performance).
- `THEME.md` — Academic Emerald Green color palette, Bangla typography, mobile-first breakpoints, and CSS variables.

---

## Coding & Architecture Rules

1. **Strict TypeScript:** `strict: true` everywhere. Never use `any` unless documented with a comment explaining why.
2. **Database Discipline:** Every schema change goes into a numbered SQL migration under `backend/supabase/migrations/`. Enable RLS on every table. Never use deep `OFFSET` pagination on large tables—use keyset/cursor pagination.
3. **Security & Secrets:** Never expose `SUPABASE_SERVICE_ROLE_KEY` or server AI keys in `frontend/`. Never send `correct_option` to clients before answering in practice/exam mode.
4. **Module Boundaries:** Backend modules in `backend/src/modules/<module>/` may import another module ONLY through its `index.ts`—never directly from another module's `*.repository.ts`.
5. **UI & Bangla Typography:** Follow `THEME.md` (`Noto Sans Bengali`, `Inter`, `JetBrains Mono`, `line-height: 1.7` for Bangla, `letter-spacing: 0`, `tabular-nums` on numbers/timers, mobile-first `min-h-[44px]`/`48px` touch targets, optimistic UI + zero-CLS skeletons).
6. **Verification:** After every change, run `lint`, `typecheck`, `test`, and `build` and fix any failures before reporting done.

---

## Common Commands

### Frontend (`cd frontend`)
- `npm run dev` — Start Next.js dev server (`localhost:3000`)
- `npm run build` — Production build
- `npm run lint` — ESLint check
- `npm run typecheck` — TypeScript check (`tsc --noEmit`)
- `npm run test` — Run Vitest unit/component tests

### Backend (`cd backend`)
- `npm run dev` — Start backend API server in watch mode
- `npm run build` — Compile TypeScript
- `npm run lint` — ESLint check
- `npm run typecheck` — TypeScript check (`tsc --noEmit`)
- `npm run test` — Run Vitest unit tests

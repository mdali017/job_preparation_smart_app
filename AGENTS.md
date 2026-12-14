# Workspace Agent Guidelines (`AGENTS.md`)

## UI, Theme & Typography (Always Apply)

For **all** frontend, UI, styling, and component tasks in this repository, you MUST follow the design system in [THEME.md](./THEME.md) without needing to be reminded by the user:

1. **Theme Color (Academic Emerald Green):**
   - Primary: `#059669` (`emerald-600`), Hover: `#047857` (`emerald-700`), Active: `#065F46` (`emerald-800`), Light/Dark-mode Accent: `#10B981` (`emerald-500`), Soft Fill: `#ECFDF5` (`emerald-50`).
   - Light Surfaces: Page `#F8FAF9`, Card `#FFFFFF`, Muted `#F1F5F3`, Border `#E2E8E5`, Text `#0F172A` / `#475569`.
   - Dark Surfaces: Page `#0B1210`, Card `#111C18`, Muted `#172620`, Border `#22362E`, Text `#F1F5F9` / `#94A3B8`.
   - Do not invent random blues, purples, or neon greens as the primary brand color.
2. **Fonts & Bangla Text:**
   - Load `Noto Sans Bengali` + `Inter` (and `JetBrains Mono` for timers/scores) via `next/font/google`.
   - Use `line-height: 1.7` for Bangla body text (`1.75` for MCQ stems, `1.3–1.35` for headings) and keep `letter-spacing: 0` on all Bangla text.
   - Use `tabular-nums` for countdown timers, scores, and percentages.
3. **Mobile-First Responsiveness (Mandatory for Every Component & Text):**
   - Design for mobile (`360px–430px`) **first**, then scale up (`sm:`, `md:`, `lg:`). Never allow horizontal page overflow.
   - Use responsive type sizes from `THEME.md` (e.g., `h1`: `text-2xl md:text-[2rem]`, `h2`: `text-lg md:text-2xl`, MCQ stem: `text-base md:text-lg`, inputs: minimum `16px` on mobile to prevent iOS zoom).
   - Enforce touch-friendly targets: `min-h-[44px]` for all buttons/links/tabs and `min-h-[48px]` with `gap-3` for MCQ options; use bottom-sticky bars for primary mobile exam controls and convert wide tables to mobile cards on `< md`.
4. **Single Source of Truth:**
   - Define the CSS variables from `THEME.md` in `globals.css` (or Tailwind `@theme`) when scaffolding the frontend, and use semantic theme tokens/variables rather than hardcoded one-off colors.

---

## Project Folder Structure & Backend Module System (Mandatory)

All code in this repository MUST follow the split between `frontend/` (feature-based Next.js App Router) and `backend/` (modular domain architecture + Supabase + background workers):

### 1. `frontend/` (Feature-Based Next.js App Router)
- `src/app/` — Thin route files, layouts, and route groups `(auth)`, `(learner)`, `(admin)`, plus `api/health`. Do NOT put business logic or large API clients inside `src/app/`.
- `src/features/<feature>/` — Domain feature modules (`auth`, `taxonomy`, `questions`, `imports`, `duplicates`, `practice`, `daily-tasks`, `focus-plans`, `tests`, `articles`, `progress`, `feedback`). Each feature owns `components/`, `api/` (RTK Query endpoints injected into `baseApi`), `hooks/`, `types/`, and `utils/`.
- `src/components/` — Shared UI primitives (`ui/`), app shells (`layout/`), and cross-feature widgets (`question/QuestionPlayer.tsx`, `question/RepeatBadge.tsx`).
- `src/store/` — Redux Toolkit store (`index.ts`, `hooks.ts`, `baseApi.ts`).
- `src/lib/` — Supabase SSR clients (`supabase/client.ts`, `supabase/server.ts`, `supabase/middleware.ts`), IndexedDB offline queue (`db/`), `Asia/Dhaka` date helpers (`date.ts`), and shared utilities.
- `src/types/database.types.ts` — Auto-generated Supabase TypeScript types (single source of truth).
- `e2e/` — Playwright end-to-end specs (mobile `375x812` + desktop).

### 2. `backend/` (Domain Module System + Supabase + Workers)
- `src/modules/<module>/` — Every backend domain (`auth`, `taxonomy`, `questions`, `imports`, `dedupe`, `practice`, `daily-tasks`, `focus-plans`, `tests`, `articles`, `progress`, `feedback`, `health`) MUST be implemented as a self-contained module with clear boundaries:
  - `<module>.routes.ts` — Route definitions, auth/role guards, and rate-limit middleware.
  - `<module>.controller.ts` — HTTP request parsing and response formatting only (zero business logic or direct DB queries).
  - `<module>.service.ts` — Domain business logic, caching orchestration, and cross-module coordination.
  - `<module>.repository.ts` — Database / Supabase / RPC / pgvector queries only.
  - `<module>.schema.ts` — Zod input/output validation schemas.
  - `<module>.types.ts` — Module DTOs and TypeScript interfaces.
  - `index.ts` — Public module exports. **Rule:** One module may only import another module's `index.ts` (service/types), NEVER its internal repository.
- `src/core/` — Cross-cutting infrastructure (`config/`, `middleware/`, `cache/`, `queue/`, `rate-limit/`, `errors/`, `logger/`).
- `src/workers/` — Async background workers (`pdfSplitter`, `pageExtractor`, `answerKeyMatcher`, `importQueue`, `embeddingWorker`) so heavy AI/PDF tasks never block HTTP requests.
- `src/jobs/` — Scheduled jobs (e.g., expired mock-exam `submit_test` every minute, embedding backfills).
- `supabase/` — `migrations/` (numbered SQL files, RLS on every table, views, RPCs), `functions/`, `seed.sql`, `config.toml`.
- `benchmark/` — Extraction accuracy fixtures and `report.md`.

---

## High-Scale Performance & Zero-Loading-Issue Rules (100K–1M / 1–10 Lakh Users)

Design every database table, API endpoint, worker, and UI screen to handle **100,000 to 1,000,000 (1–10 lakh) active users** smoothly with **no blocking loaders or lag**:

1. **Database & Query Discipline (No Slow Queries or Full Scans):**
   - **Cursor / Keyset Pagination Only:** Never use deep `OFFSET` pagination on large tables (`questions`, `attempts`, `test_results`, `question_audit_log`). Always use keyset/cursor pagination (`created_at, id`).
   - **Mandatory Hot-Path Indexes:** Maintain composite and partial indexes on `attempts(user_id, created_at DESC)`, `attempts(user_id, question_id)`, `daily_tasks(user_id, date)`, `questions(topic_id, status) WHERE status = 'published' AND answer_verified = true`, `study_plans(user_id) WHERE status = 'active'`, and `test_questions(test_id, order_no)`.
   - **Pre-Aggregated Analytics (No Live Million-Row Scans):** Never aggregate raw `attempts` across 100k+ rows in the browser or with unindexed live scans. Use SQL summary tables/materialized views/RPCs (`user_topic_stats`, `question_repeat_counts`) kept under **`< 100ms` P95** (hard cap `< 300ms`).
   - **Strict Column Projection & Zero N+1:** Never `SELECT *`. Never expose `correct_option` to clients before answering in practice/exam mode. Fetch mock exam questions in **batches of 25** (never 200 at once or 1-by-1).
   - **Connection Pooling:** Use Supabase Supavisor transaction pooling for serverless/worker traffic and enforce statement timeouts on heavy queries.

2. **Multi-Layer Caching & Edge Delivery (Instant Repeat Views):**
   - **CDN / ISR Cache:** Cache shared read-heavy data (`taxonomy` tree, `exam_editions`, published `articles`, syllabus tables) with `Cache-Control` (`s-maxage` + `stale-while-revalidate`).
   - **Server Cache (Redis / Upstash):** Cache hot taxonomy trees, daily task snapshots, and distributed rate limits (`login`, `save_answer`, `imports`) inside `backend/src/core/cache/` and `backend/src/core/rate-limit/`.
   - **RTK Query Client Cache:** Configure normalized `tagTypes`, reasonable `keepUnusedDataFor`, and prefetching so back/forward navigation renders in **0ms** without re-fetching.

3. **Zero-Loading-Issue Frontend Execution:**
   - **Streaming SSR & Suspense:** Render shells and critical content via Next.js Server Components with granular `<Suspense>` boundaries—never block an entire page on a secondary widget.
   - **Optimistic UI First:** MCQ selection, bookmarking, mark-for-review, and daily task step completion MUST update the UI immediately (`< 16ms`) and sync asynchronously.
   - **Background Prefetching:** Prefetch the next 25-question batch in mock exams (`tests/[id]/run`) and the next page in infinite practice (`practice/[topicId]`) before the user reaches the boundary.
   - **Offline-First Exam Sync:** Queue `save_answer` writes in `IndexedDB` (`src/lib/db/`) when offline or on unstable 2G/3G networks and auto-sync with last-write-wins + exponential backoff.
   - **Lean Bundles for Budget Android Devices:** Code-split heavy admin editors, PDF viewers, and analytics charts via `next/dynamic`; use compressed images (`WebP`/`AVIF`) with explicit dimensions to guarantee zero layout shift.

4. **Async Offloading & Security Isolation:**
   - **Offload Heavy Work:** PDF splitting, Vision LLM extraction, embedding generation, and bulk export/aggregation MUST run asynchronously in `backend/src/workers/` with bounded concurrency, retries, and idempotency keys.
   - **Key & RLS Isolation:** Never import `backend/` server secrets (`SUPABASE_SERVICE_ROLE_KEY`, LLM keys) into `frontend/`. Enforce RLS on every table and bucket.

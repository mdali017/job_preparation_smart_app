# Backend Module System (`backend/src/modules/<module>/`)

Every domain module in `backend/src/modules/` follows a strict 7-file layered structure:

```text
<module>/
├── <module>.routes.ts      # Express/Fastify/Hono routes, auth/role guards & rate limits
├── <module>.controller.ts  # Request parsing & HTTP response mapping only
├── <module>.service.ts     # Business logic, cache strategy & cross-module calls
├── <module>.repository.ts  # Supabase / Postgres / RPC / pgvector queries (cursor pagination, explicit columns)
├── <module>.schema.ts      # Zod validation schemas
├── <module>.types.ts       # Domain DTOs & interfaces
└── index.ts                # Public module barrel (export service, router, types)
```

## Module Isolation & Scale Rules
1. **Strict Boundary:** A module may import another module ONLY through its `index.ts` (service/types) — never directly from another module's `*.repository.ts`.
2. **Cursor Pagination Only:** Never use deep `OFFSET` on large tables (`questions`, `attempts`, `test_results`).
3. **Cache First:** Read-heavy endpoints (taxonomy, articles, stats) check `src/core/cache/` before hitting Postgres.
4. **No Blocking Heavy Work:** PDF splitting, Vision LLM extraction, and embedding jobs MUST enqueue into `src/workers/`.

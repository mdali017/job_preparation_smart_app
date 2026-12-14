# Frontend Feature Modules (`frontend/src/features/<feature>/`)

Every domain feature in `frontend/src/features/` is self-contained:

```text
<feature>/
├── api/          # RTK Query endpoints injected into src/store/baseApi.ts
├── components/   # Feature-specific UI (mobile-first, THEME.md tokens, zero-CLS skeletons)
├── hooks/        # Custom hooks (optimistic updates, offline sync, keyboard shortcuts)
├── types/        # Feature TypeScript interfaces (extending src/types/database.types.ts)
└── utils/        # Pure helper functions (normalizers, formatters, validators)
```

## Rules
- `src/app/` routes remain thin wrappers importing from `src/features/*` and `src/components/*`.
- Never place `SUPABASE_SERVICE_ROLE_KEY` or server-only AI keys in `frontend/`.
- Follow `AGENTS.md` and `THEME.md` for all UI, Bangla typography, caching, and zero-loading-issue patterns.

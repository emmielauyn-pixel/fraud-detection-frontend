# RegVerify

A registration fraud screening tool that scores incoming registrations (0–100 risk) and returns a decision, explanation, and list of detected risk signals.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/reg-verify run dev` — run the frontend (port 19514)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string (auto-provisioned)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, TailwindCSS, shadcn/ui, wouter, TanStack Query
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI contract (source of truth)
- `lib/db/src/schema/submissions.ts` — DB schema (submissions table)
- `artifacts/api-server/src/routes/verify.ts` — `/verify`, `/submissions`, `/stats` routes
- `artifacts/api-server/src/lib/fraudScore.ts` — fraud scoring logic (pure function, no DB)
- `artifacts/reg-verify/src/` — React frontend
- `lib/api-client-react/src/generated/` — generated React Query hooks
- `lib/api-zod/src/generated/` — generated Zod schemas (used by server)

## Architecture decisions

- Fraud scoring is a pure in-process function (`fraudScore.ts`) — no external AI/ML service needed; rules-based with signals for: disposable email, role-based email, suspicious name, invalid/repeated phone, generic company, domain mismatch, generic job title, short answers, and timestamp anomalies.
- All API shapes are defined in OpenAPI first; types flow from spec → Zod (server) and React Query hooks (client) via Orval codegen.
- Submissions are persisted to Postgres so the history and stats pages show real data across sessions.
- Score thresholds: 0–29 = approve (green), 30–69 = review (amber), 70–100 = reject (red).

## Product

- **Verify Record** (`/`): Fill in name, email, phone, company, job title, and custom Q&A pairs → submit to get a fraud score, decision, explanation, and list of risk signals displayed inline.
- **History** (`/history`): Table of all past submissions with scores and decisions.
- **Intelligence / Stats** (`/stats` or `/intelligence`): Aggregate dashboard — total submissions, decision breakdown, average score, high-risk count.

## User preferences

_Populate as you build._

## Gotchas

- Always re-run `pnpm --filter @workspace/api-spec run codegen` after editing `openapi.yaml`.
- DB schema changes: edit `lib/db/src/schema/`, then run `pnpm --filter @workspace/db run push`.
- The `submissions` table stores `customAnswers` and `signals` as JSONB columns.

## Pointers

- See the `pnpm-workspace` skill for workspace structure and TypeScript setup.
- See `.local/skills/react-vite/SKILL.md` for frontend conventions.

# AGENTS.md – workIT

Instructions for coding agents. workIT is a web app for organising work in small companies: projects, tasks with instructions, Kanban, time tracking, a daily plan and a manager dashboard. Roles: employee, project manager, company manager.

Stack: frontend React 19 + TypeScript + Vite, backend Node.js 24 + Express 5 + TypeScript + Prisma 6, PostgreSQL database, JWT + bcrypt authentication. Lint: oxlint, tests: Vitest.

## Commands

Prerequisites: Node.js 24, npm, Docker (for the local PostgreSQL database).

| Purpose | Frontend (`cd frontend`) | Backend (`cd backend`) |
|---|---|---|
| Install | `npm install` (or `npm install` in the root) | `npm install` (also runs `prisma generate`, needs `.env`) |
| Run | `npm run dev` → http://localhost:5173 | `npm run dev` → http://localhost:3001/api/health |
| Lint | `npm run lint -- --deny-warnings` | `npm run lint -- --deny-warnings` |
| Type check | `npm run typecheck` | `npm run typecheck` |
| Tests | `npm test` | `npm test` |
| Build | `npm run build` (→ `dist/`) | `npm run build` (→ `dist/`), start with `npm start` |

- Local database: `docker run -d --name workit-db -e POSTGRES_PASSWORD=password -e POSTGRES_DB=workit -p 5432:5432 postgres:17`, then in `backend`: `npm run db:migrate` and `npm run db:seed` (seed users, password `geslo123`, e.g. `ana.novak@workit.si` employee, `luka.kovac@workit.si` project manager, `neza.pirc@workit.si` company manager). Luka manages all four seed projects and is a member of each; Neža manages none.
- The user creates `backend/.env` from `backend/.env.example`; the agent does not read or edit it.
- In development Vite proxies `/api` to `http://localhost:3001`, so both parts must be running.
- Tests need no database: backend tests replace Prisma with a mock.
- The lint and test commands are the same as in the pipeline (`.github/workflows/ci-cd.yml`).

## Structure

```text
.github/workflows/ci-cd.yml   pipeline: lint → build → test → deploy (Netlify, Render, Neon)
backend/
  src/app.ts                  Express app, all /api/* endpoints
  src/server.ts               server start (app.listen)
  src/auth.ts                 JWT: createToken, requireAuth, AuthRequest
  src/db.ts                   Prisma client (prisma)
  prisma/schema.prisma        data model; prisma/migrations/ migrations; prisma/seed.ts seed data
  generated/prisma/           generated Prisma client (never edit by hand)
  test/                       Vitest + supertest
frontend/
  src/pages/                  pages (*Page.tsx); routing in src/routes/AppRouter.tsx
  src/components/<area>/      components by area (tasks, projects, my-day, time-tracking …)
  src/components/common/PreviewProvider.tsx  one modal dialog for all forms, opened with usePreview().open({ kind }); fields in PreviewFields.tsx, task form in tasks/TaskForm.tsx
  src/components/tasks/KanbanBoard.tsx       keeps its own copy of tasks (cards); new tasks from data are appended
  src/context/                AuthProvider (login), DataProvider (data from /api/bootstrap)
  src/services/api.ts         apiRequest – the only way to call the backend
  src/types/                  types (ui.ts, auth.ts)
  src/styles/                 CSS
  test/                       Vitest + Testing Library (jsdom)
mcp-server/                   our MCP server: the agent uses workIT through the backend API (README.md inside)
docs/                         documentation in Slovenian (01–07, adr/, Wireframes/, specs/)
```

## Documentation – when to read it

- `docs/05-uporabniske-zgodbe.md` – user stories with acceptance criteria. Read before any change to functionality; the criteria are the definition of done.
- `docs/07-pregled-projekta.md` – what was implemented and what was missing at takeover (commit `45f1ae4`); it is not updated, features finished since then are in `docs/specs/`. Read before starting work on a story.
- `docs/specs/NNN-<name>/` – spec-driven flow (spec.md → plan.md → tasks.md). When working on a feature, read its folder first.
- `docs/adr/` – architecture decisions. Read before changing architecture, libraries or technologies. ADR-0005 (`pg`) is outdated: the code uses Prisma ORM.
- `docs/03-podatkovni-model.md` and `backend/prisma/schema.prisma` – before working with data.
- `docs/06-wireframe-i.md` and `docs/Wireframes/` – before UI changes.

## Coding and naming conventions

General
- TypeScript everywhere, no `any`. Import types with `import type`.
- No comments in code (only if unavoidable, at most three words).
- Do only what the task or spec asks; no extra features, files or libraries.
- Naming: variables and functions camelCase, types and components PascalCase, CSS classes kebab-case.
- User-facing texts and error messages are in Slovenian, identifiers in code are in English.
- Documentation in `docs/`, `README.md` and pull request descriptions is written in Slovenian; agent files (`AGENTS.md`, skills) in English.

Backend
- ESM: relative imports end with `.js` (`import { prisma } from "./db.js"`).
- Endpoints live in `src/app.ts` under `/api/...`; protected ones use `requireAuth`, the logged-in user is in `req.auth` (`id`, `role`).
- Database access only through `prisma` from `src/db.ts`; check permissions in the query (e.g. `where: { id, userId: req.auth!.id }`).
- Errors as JSON `{ message: "…" }`: 400 invalid data, 401 not logged in, 403 no permission, 404 missing or not visible to the user, 409 conflict.
- Database enums (`TODO`, `IN_PROGRESS`, `DONE` …) are mapped to Slovenian labels in the backend (`taskStatus`, `roleLabel` in `app.ts`); the frontend receives labels.

Frontend
- Function components, file name = component name (`KanbanBoard.tsx`), `export default`. Page names end with `Page`.
- Call the backend only with `apiRequest` from `src/services/api.ts`; shared data is in `useAppData()` (DataContext), data changes go through DataProvider.
- Hooks start with `use`; data types are in `src/types/ui.ts`.

Tests
- Backend: `backend/test/<topic>.test.ts`, supertest on `app`, Prisma mock with `vi.hoisted` + `vi.mock("../src/db.js")`, token from `createToken`.
- Frontend: `frontend/test/<topic>.test.ts(x)`, Testing Library, replace `fetch` with `vi.stubGlobal`.
- `describe`/`it` names in Slovenian; every new endpoint or rule gets tests for success and for rejection.

Git
- Work on a separate branch, merge into `main` only through a pull request (protected branch: lint, build, test must be green).
- One-line commit: `type(scope): description` (feat, fix, chore, docs, refactor, test, style, perf), lowercase, imperative, at most 10 words, no body.

## Skills

Repeatable procedures in `.claude/skills/<name>/SKILL.md`; follow the matching one:
- `add-api-endpoint` – new backend endpoint in `app.ts` + frontend wiring through `apiRequest` and DataProvider.
- `write-tests` – backend (supertest, Prisma mock) and frontend (Testing Library) tests by our conventions.

## Before handing in a change

In `frontend` and `backend` run `npm run lint -- --deny-warnings`, `npm run typecheck` and `npm test`. After changes in `mcp-server` run `npm run lint -- --deny-warnings`, `npm run typecheck` and `npm run build` there. All must pass. If a test fails, fix the code, not the test (change a test only if it is wrong and the user confirms). Report the results to the user.

## MCP servers (`.mcp.json`)

- `github` – remote GitHub MCP server (toolsets `repos`, `pull_requests`) for `MikiTsa/RIRS-Projekt`: open and read pull requests, read files, branches and commits. Open PRs into `MikiTsa/RIRS-Projekt` `main`, never into the upstream `Sarschi03/RIRS-Projekt`.
- Auth: the token is read from the environment variable `GITHUB_PAT` (fine-grained token, only this repository); never write a token into `.mcp.json` or any file. Check the connection with `/mcp`.
- `workit` – our server in `mcp-server/` (stdio): the agent uses the running workIT app as its own employee account. Tools `list_projects`, `list_tasks` (read) and `update_task_status` (write), resource `workit://data-model` (entities, labels, permission rules; read it first). Use it to read or change app data, not to change code.
- `workit` needs the backend running, a build (`npm ci` and `npm run build` in `mcp-server`) and the user environment variables `WORKIT_EMAIL`, `WORKIT_PASSWORD` (optional `WORKIT_API_URL`, default `http://localhost:3001`). Never put credentials in a file and never log in as a seed user through it.

## Sensors and safety limits (Claude Code, `.claude/settings.json`)

- Hook: after every `Edit`/`Write` of a `.ts/.tsx/.js` file in `frontend/`, `backend/` or `mcp-server/`, `.claude/hooks/lint-changed.mjs` runs `oxlint --deny-warnings` on that file; findings come back to the agent, fix them before continuing.
- Allowed without a prompt: `npm run lint`, `npm run typecheck`, `npm test`, `npx vitest run`, `npm run build`.
- Always asks the user: edits of workflows, migrations, `schema.prisma`, `Dockerfile`, `.env.example`, `.mcp.json`, `.claude/`; `npm install`, `npm run db:*`, `npx prisma`, `git push`.
- Denied: reading or editing `.env`, reading private keys (`*.pem`, `*.key`, `~/.ssh`); `rm -rf`, `git push --force`/`-f`, `git reset --hard`, `prisma migrate reset`.
- Do not try to get around a denied action (other commands, scripts); ask the user instead. Force pushes to `main` are also blocked by GitHub branch protection.
- Personal overrides go to `.claude/settings.local.json` (not committed).

## Do not change without the user's explicit confirmation

- `backend/prisma/migrations/` (never edit existing migrations) and `backend/prisma/schema.prisma`
- `.github/workflows/` (pipeline and deployment)
- environment configuration: `.env*`, `backend/prisma.config.ts`, `backend/Dockerfile`
- tool configuration: `vite.config.ts`, `vitest.config.ts`, `.oxlintrc.json`, `tsconfig*.json`
- dependencies: `package.json`, `package-lock.json` (new libraries)
- agent settings: `AGENTS.md`, `CLAUDE.md`, `.claude/`, `.mcp.json`
- accepted ADRs and `docs/05-uporabniske-zgodbe.md` (a new decision = a new ADR)
- `backend/generated/` is never edited (`npm run db:generate`)
- `npm run db:migrate` and `npm run db:seed` only on the local database (the seed deletes all data)

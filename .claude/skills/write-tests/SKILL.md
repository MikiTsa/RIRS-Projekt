---
name: write-tests
description: Write Vitest tests for workIT by the project's conventions – backend API tests with supertest and a mocked Prisma client, frontend tests with Testing Library and a stubbed fetch. Use whenever you add or change an endpoint, a business rule, a helper function, a context provider or a component, or when acceptance criteria of a user story must be covered by tests.
---

# Write tests

## Rules

- Location: `backend/test/<topic>.test.ts`, `frontend/test/<topic>.test.ts(x)`. Never inside `src/` (the build compiles `src/`, coverage measures `src/`).
- One new file per topic (e.g. `tasks.test.ts`); extend an existing file only for the same topic.
- `describe` = the unit under test (`"PATCH /api/tasks/:id/status"`, `"KanbanBoard"`), `it` = expected behaviour in Slovenian (`"zavrne spremembo naloge, ki ni dodeljena uporabniku"`).
- Every acceptance criterion and every rule gets at least one test; every rule gets a success case and a rejection case.
- No real database and no network: mock Prisma in the backend, stub `fetch` in the frontend. No snapshot tests.
- If a test fails, fix the code, not the test (unless the test is wrong and the user agrees).

## Backend template (supertest + mocked Prisma)

```ts
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const prisma = vi.hoisted(() => ({
  <model>: { findFirst: vi.fn(), update: vi.fn() },
}));
vi.mock("../src/db.js", () => ({ prisma }));

const { app } = await import("../src/app.js");
const { createToken } = await import("../src/auth.js");

const employeeToken = createToken({ id: 3, role: "EMPLOYEE" });

beforeEach(() => {
  vi.resetAllMocks();
});

describe("PATCH /api/<resources>/:id", () => {
  it("brez žetona vrne 401", async () => {
    const response = await request(app).patch("/api/<resources>/1").send({});
    expect(response.status).toBe(401);
  });

  it("zavrne neveljavne podatke", async () => {
    const response = await request(app).patch("/api/<resources>/1").set("Authorization", `Bearer ${employeeToken}`).send({ <field>: "NAPACNO" });
    expect(response.status).toBe(400);
    expect(prisma.<model>.update).not.toHaveBeenCalled();
  });

  it("uspešno shrani spremembo", async () => {
    prisma.<model>.findFirst.mockResolvedValue({ id: 1, <fields> });
    prisma.<model>.update.mockResolvedValue({ id: 1, <updated fields> });
    const response = await request(app).patch("/api/<resources>/1").set("Authorization", `Bearer ${employeeToken}`).send({ <field>: <valid value> });
    expect(response.status).toBe(200);
    expect(prisma.<model>.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 1 } }));
  });
});
```

- `vi.hoisted` + `vi.mock("../src/db.js")` must come before importing `app`; import `app` with `await import`.
- List in the mock only the Prisma methods the route uses; return objects with the fields the route reads (include relations such as `project`, `assignedTo` when the response maps them).
- Check the `where` passed to Prisma when the rule is enforced in the query (e.g. `toHaveBeenCalledWith({ where: { id: 5, userId: 3 } })`).
- Pure functions exported from `src/app.ts` are tested directly (see `backend/test/helpers.test.ts`).

## Frontend template (Testing Library + stubbed fetch)

```tsx
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

function mockFetch(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue({ ok: status < 400, json: async () => body });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});
```

- Components that use a context get it through the provider value, e.g. `<AuthContext.Provider value={...}>` or `<DataContext.Provider value={...}>` (see `frontend/test/RouteGuards.test.tsx`); routes through `MemoryRouter`.
- Interact with `fireEvent` (`@testing-library/user-event` is not installed); find elements by role or label (`screen.getByRole`, `screen.getByLabelText`), like a user would.
- Assert the request: `expect(fetchMock).toHaveBeenCalledWith("/api/<path>", expect.objectContaining({ method: "PATCH" }))`.
- With the real `DataProvider`, `fetch` must answer by URL and method (`/api/bootstrap` plus the call under test), as in `frontend/test/KanbanBoard.test.tsx`; the single-response `mockFetch` above fits only one request.
- jsdom does not implement `<dialog>.showModal()`: test a form shown in `PreviewProvider` as its own component with an `onClose` mock (see `frontend/test/TaskForm.test.tsx`).

## Run

- All: `npm test` in `backend` or `frontend` (Vitest with coverage into `coverage/`, gitignored).
- One file while working: `npx vitest run test/<topic>.test.ts`.
- Finish with the full check from `AGENTS.md` (lint, typecheck, tests in both parts).

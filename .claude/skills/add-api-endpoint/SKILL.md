---
name: add-api-endpoint
description: Add a new REST endpoint to the workIT backend (Express + Prisma in backend/src/app.ts) and connect it to the frontend through apiRequest and DataProvider. Use when a user story or task needs the backend to save, change, delete or return data that no endpoint provides yet, e.g. saving a task status, adding a time entry or creating a project.
---

# Add an API endpoint

Follow the steps in order. Conventions come from `AGENTS.md`; this skill adds the procedure.

## 1. Decide the contract

- Read the acceptance criteria (`docs/05-uporabniske-zgodbe.md`, `docs/specs/NNN-<name>/spec.md`).
- Method and path: REST, plural nouns, under `/api`.
  - `GET /api/<resources>` read, `POST /api/<resources>` create, `PATCH /api/<resources>/:id` change some fields, `PATCH /api/<resources>/:id/<field>` change one field with its own rules, `DELETE /api/<resources>/:id` delete.
- Who may call it: logged in? which role? only the owner, the assignee or project members?
- Input uses database enum values (`IN_PROGRESS`, `EMPLOYEE`), like `role` in `/api/auth/register`. Output uses the same shape and Slovenian labels as the matching item in `/api/bootstrap`, so the frontend can put it straight into its state.
- If the data model must change (`backend/prisma/schema.prisma`, a new migration): stop and ask the user first.

## 2. Backend (`backend/src/app.ts`)

Add the route after the existing routes and **before** the error handler `app.use((error, …))` at the end of the file. Express 5 passes errors from async handlers to that handler, so no `try/catch`.

```ts
app.patch("/api/<resources>/:id", requireAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const value = req.body.<field>;
  if (!Number.isInteger(id) || !<value is valid>) {
    res.status(400).json({ message: "<Slovenian message>" });
    return;
  }
  const item = await prisma.<model>.findFirst({ where: { id, <visible to req.auth!> } });
  if (!item) {
    res.status(404).json({ message: "<Slovenian message>" });
    return;
  }
  if (<req.auth! may not change it>) {
    res.status(403).json({ message: "<Slovenian message>" });
    return;
  }
  const updated = await prisma.<model>.update({ where: { id }, data: { <field>: value } });
  res.json(<same shape as in /api/bootstrap>);
});
```

Order of checks and status codes:
1. `requireAuth` → 401 without a valid token.
2. Invalid input (id not a number, unknown enum value, missing field) → 400.
3. Not found **or not visible** to this user → 404. Put visibility in the `where` (reuse `projectScope(req.auth!)` for project data) so other users' data is never revealed.
4. Visible, but this user may not do the action → 403.
5. Success → 200 with the updated item (201 for a created one).

Validate enums with `Object.values(<Enum>).includes(value)`. Map enums to labels with the existing maps (`taskStatus`, `projectStatus`, `priorityLabel`, `roleLabel`); if the item shape is built inline in `/api/bootstrap`, move it into a small function and use it in both places.

## 3. Frontend

1. `frontend/src/types/ui.ts`: add the fields the UI needs.
2. `frontend/src/context/DataContext.ts`: add the new function to the context type.
3. `frontend/src/context/DataProvider.tsx`: implement it like `toggleDailyTask`: update `data` optimistically, call `apiRequest(path, { method, body: JSON.stringify(...) })`, on error call `refresh()` and rethrow.
4. Components call it through `useAppData()` and show the error message to the user (Slovenian), never fail silently.

## Create (POST)

Differences when the endpoint creates an item (example: `POST /api/tasks`):
- Step 2 validates the whole body: required strings trimmed and not empty, ids positive integers, dates parsed strictly (`2026-02-30` must be rejected), optional enums get their default.
- A check that needs the loaded record (e.g. the assignee must be a member of the project) comes after the 403 check and returns 400.
- `prisma.<model>.create({ data, include })`, then `res.status(201).json(<same shape as in /api/bootstrap>)`.
- `DataProvider`: no optimistic update (the server assigns the id). Call `apiRequest`, then add the returned item to `data`; on error do not call `refresh()`, rethrow so the form stays open with its values and shows the message.

## 4. Tests

Use the `write-tests` skill. For the endpoint: 401 without a token, 400 invalid input, 404 not visible, 403 not allowed (if the rule exists), 200 success, and check that `prisma.<model>.update` was called with the right data on success and not called on every rejection. For the frontend: the provider/component calls the right path and method.

## 5. Verify and finish

- In `backend` and `frontend`: `npm run lint -- --deny-warnings`, `npm run typecheck`, `npm test`.
- Optional manual check with both parts running: log in as a seed user, perform the action, refresh the page, the change must stay.
- Tick the task in `docs/specs/NNN-<name>/tasks.md`. A new architectural decision (new library, new pattern) needs an ADR – ask the user.

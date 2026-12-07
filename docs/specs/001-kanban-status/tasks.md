# 001 – Naloge: Shranjevanje statusa nalog na Kanban tabli

- **Specifikacija:** `spec.md` (Z1–Z6, SK1–SK10) · **Načrt:** `plan.md`
- **Veja:** `feat/kanban-status`
- **Postopek:** skupine po vrsti; ena skupina = en commit. Po vsaki skupini: preverjanje iz skupine, pregled uporabnika, commit z navedenim sporočilom; naloge skupine se odkljukajo v istem commitu. Naslednja skupina se začne šele po commitu prejšnje.
- **Skilli:** `add-api-endpoint` (skupine 1–4), `write-tests` (skupini 2 in 4).

## Skupina 1 – Izvajalec naloge v `/api/bootstrap`

Commit: `feat(backend): add assignee id to tasks in bootstrap`

- [x] **T1.1 – Funkcija `taskScope(user)`.** Poleg `projectScope`: `{}` za vodjo podjetja, sicer `{ project: projectScope(user) }`; `/api/bootstrap` jo uporabi pri `prisma.task.findMany`.
  - Datoteke: `backend/src/app.ts`
  - SK: priprava za SK5 (pravilo vidnosti zapisano enkrat)
  - Preverjanje: `npm run typecheck`, `npm test` v `backend` – zeleno, obstoječi testi nespremenjeni.
- [x] **T1.2 – Funkcija `taskItem(task)` z `assigneeId`.** Preslikava naloge iz `/api/bootstrap` se nespremenjena premakne v funkcijo in dobi `assigneeId` (`String(task.assignedToId)` ali `null`); `/api/bootstrap` jo uporabi.
  - Datoteke: `backend/src/app.ts`
  - SK: SK4 (podatek za vmesnik), SK9 (oznake statusov ostanejo)
  - Preverjanje: `npm run lint -- --deny-warnings`, `npm run typecheck`, `npm test` v `backend` – zeleno; v diffu se oblika naloge razlikuje le po novem polju.

## Skupina 2 – Končna točka `PATCH /api/tasks/:id/status`

Commit: `feat(backend): add endpoint to change status of assigned task`

- [x] **T2.1 – Backend testi (najprej).** `describe("PATCH /api/tasks/:id/status")` z 9 testi iz `plan.md` §5: 401 brez žetona; 400 za neveljaven, manjkajoč status in oznako `"V teku"`; 400 za neštevilčen ID; 404 za nevidno/neobstoječo nalogo (s preverjanjem `where` v `findFirst`); 403 za tujo, nedodeljeno nalogo in vodjo podjetja brez dodelitve; 200 za zaposlenega in vodjo projekta z dodeljeno nalogo (preverjen klic `update` in telo odgovora). Pri vsaki zavrnitvi `update` ni klican.
  - Datoteke: `backend/test/tasks.test.ts` (nova)
  - SK: SK1, SK4, SK5, SK6, SK7
  - Preverjanje: `npx vitest run test/tasks.test.ts` v `backend` – novi testi padejo (točka še ne obstaja).
- [x] **T2.2 – Končna točka.** Pred upravljalcem napak: 401 (`requireAuth`) → 400 (ID, `TaskStatus`) → 404 (`findFirst` z `taskScope`) → 403 (`assignedToId !== req.auth!.id`) → `update` z `include` → 200 `taskItem(...)`. Sporočila v slovenščini kot v `plan.md` §2.
  - Datoteke: `backend/src/app.ts`
  - SK: SK1, SK4, SK5, SK6, SK7
  - Preverjanje: `npx vitest run test/tasks.test.ts` zeleno; nato `npm run lint -- --deny-warnings`, `npm run typecheck`, `npm test` v `backend` – vse zeleno.

## Skupina 3 – Podatkovni sloj na frontendu

Commit: `feat(frontend): add task status update to data provider`

- [x] **T3.1 – Tip `Task`.** Novo polje `assigneeId: string | null`.
  - Datoteke: `frontend/src/types/ui.ts`
  - SK: SK4
  - Preverjanje: `npm run typecheck` v `frontend`.
- [x] **T3.2 – Tip konteksta.** `updateTaskStatus: (databaseId: number, status: Task["status"]) => Promise<void>`.
  - Datoteke: `frontend/src/context/DataContext.ts`
  - SK: SK1, SK8
  - Preverjanje: `npm run typecheck` (javi manjkajočo implementacijo do T3.3).
- [x] **T3.3 – Implementacija v `DataProvider`.** Po vzoru `toggleDailyTask`: preslikava oznaka → enum, optimistična posodobitev `data.tasks`, `apiRequest` na `/tasks/${databaseId}/status` (`PATCH`, `{ status }`), ob napaki `refresh()` in napaka naprej.
  - Datoteke: `frontend/src/context/DataProvider.tsx`
  - SK: SK1, SK8
  - Preverjanje: `npm run lint -- --deny-warnings`, `npm run typecheck`, `npm test` v `frontend` – zeleno (vedenje preverijo testi v T4.1).

## Skupina 4 – Kanban tabla

Commit: `feat(frontend): save kanban moves and limit them to assignee`

- [x] **T4.1 – Frontend testi (najprej).** `describe("KanbanBoard")` s 4 testi iz `plan.md` §5: stolpci in kartice po statusu; premik svoje naloge (kartica takoj v novem stolpcu, `fetch` z `/api/tasks/<id>/status`, `PATCH`, `{"status":"IN_PROGRESS"}`); napaka 403 (kartica nazaj, `role="alert"` s sporočilom); tuja in nedodeljena kartica brez kontrol za premik. Pravi `DataProvider`, `AuthContext.Provider`, `PreviewContext.Provider`, `vi.stubGlobal("fetch")`, premik z `fireEvent.change` na »Stolpec naloge …«.
  - Datoteke: `frontend/test/KanbanBoard.test.tsx` (nova)
  - SK: SK1, SK4, SK8, SK9
  - Preverjanje: `npx vitest run test/KanbanBoard.test.tsx` v `frontend` – testi za SK1, SK4 in SK8 padejo, SK9 je lahko že zelen.
- [x] **T4.2 – Premik le za dodeljene naloge.** `useAuth()`; kartica se sme premikati, če `task.assigneeId !== null && task.assigneeId === user?.id`; sicer `draggable={false}`, brez ročice in brez menija »Premakni kartico« (izbira stolpca, navzgor/navzdol); `moveTask` take kartice ne premakne.
  - Datoteke: `frontend/src/components/tasks/KanbanBoard.tsx`
  - SK: SK4
  - Preverjanje: test za SK4 iz T4.1 zelen.
- [x] **T4.3 – Shranjevanje, povrnitev in sporočilo.** Ob premiku v drug stolpec: zapomni prejšnji status, kartica takoj v novem stolpcu, `updateTaskStatus(task.databaseId, status)`; ob napaki kartica nazaj in `<p role="alert">` z obstoječim razredom (sporočilo iz backenda, privzeto »Statusa naloge ni bilo mogoče shraniti.«); sporočilo izgine ob naslednjem uspešnem premiku. Premik znotraj stolpca ne kliče API-ja.
  - Datoteke: `frontend/src/components/tasks/KanbanBoard.tsx`
  - SK: SK1, SK8, SK9
  - Preverjanje: `npx vitest run test/KanbanBoard.test.tsx` – vsi 4 zeleni; nato `npm run lint -- --deny-warnings`, `npm run typecheck`, `npm test` v `frontend` – vse zeleno.

## Skupina 5 – Zaključno preverjanje

Commit: `docs(specs): mark kanban status tasks as verified`

- [x] **T5.1 – Celotno preverjanje.** V `backend` in `frontend`: `npm run lint -- --deny-warnings`, `npm run typecheck`, `npm test`; obstoječi testi nespremenjeni.
  - Datoteke: –
  - SK: SK10
  - Preverjanje: vsi ukazi zeleni, rezultati sporočeni uporabniku.
- [x] **T5.2 – Ročno preverjanje** (lokalna baza s seed podatki, oba dela zagnana, koraki iz `plan.md` §5): `ana.novak` povleče »Oblikovanje pregleda projekta« v »Opravljeno« z miško, osveži stran; Majina kartica nima kontrol za premik; `maja.sever` vidi nov status, napredek »Prenova spletne strani« na nadzorni plošči je višji; pri ustavljenem backendu se kartica vrne s sporočilom.
  - Datoteke: –
  - SK: SK1, SK2, SK3, SK4, SK8, SK9, Z6
  - Preverjanje: uporabnik potrdi vse korake.
- [ ] **T5.3 – Pull request** (po commitu skupine 5 in potrditvi uporabnika; ni commit): `git push` veje, PR prek GitHub MCP v `MikiTsa/RIRS-Projekt` `main` (ne v upstream); opis: orodje in model, število popravkov agenta in ročnih posegov (poda uporabnik), kaj je bilo zaradi tega dodano v `AGENTS.md` ali skille, kako sta bila uporabljena skilla `add-api-endpoint` in `write-tests`.
  - Datoteke: –
  - SK: SK10
  - Preverjanje: cevovod (lint, build, test) na PR zelen; pregled uporabnika.

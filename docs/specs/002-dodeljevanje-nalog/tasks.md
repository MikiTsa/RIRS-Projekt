# 002 – Naloge: Dodeljevanje nalog in navodil

- **Specifikacija:** `spec.md` (Z1–Z7, SK1–SK9) · **Načrt:** `plan.md`
- **Veja:** `feat/dodeljevanje-nalog`
- **Postopek:** skupine po vrsti; ena skupina = en commit. Po vsaki skupini: preverjanje iz skupine, pregled uporabnika, commit z navedenim sporočilom; naloge skupine se odkljukajo v istem commitu. Naslednja skupina se začne šele po commitu prejšnje.
- **Skilli:** `add-api-endpoint` (skupine 1–4), `write-tests` (skupine 2, 4 in 5); skupina 6 oba skilla dopolni.

## Skupina 1 – Člani projekta v `/api/bootstrap`

Commit: `feat(backend): add project member ids to bootstrap`

- [x] **T1.1 – Polje `memberIds`.** V preslikavi projekta v `/api/bootstrap` novo polje `memberIds: project.members.map(({ userId }) => String(userId))`; druga polja nespremenjena.
  - Datoteke: `backend/src/app.ts`
  - SK: SK4 (podatek za vmesnik)
  - Preverjanje: `npm run lint -- --deny-warnings`, `npm run typecheck`, `npm test` v `backend` – zeleno, obstoječi testi nespremenjeni; v diffu se oblika projekta razlikuje le po novem polju.

## Skupina 2 – Končna točka `POST /api/tasks`

Commit: `feat(backend): add endpoint for project managers to create tasks`

- [x] **T2.1 – Backend testi (najprej).** V `backend/test/tasks.test.ts` mock razširjen s `task.create` in `project.findFirst`; nov `describe("POST /api/tasks")` z 10 testi iz `plan.md` §5: 401 brez žetona; 400 za manjkajoč ali prazen naslov, navodila, rok, odgovorno osebo; 400 za neveljaven rok (`"2026-02-30"`, `"20. 12. 2026"`), prioriteto, stanje, projekt; 404 za neobstoječ/neviden projekt (s preverjanjem `where`); 403 za drugega vodjo projekta, zaposlenega člana in vodjo podjetja; 400 za odgovorno osebo, ki ni član; 201 z vsemi podatki (preverjen klic `create` in telo odgovora); 201 s privzetima prioriteto in stanjem. Pri vsaki zavrnitvi `create` ni klican. Obstoječi testi `PATCH /api/tasks/:id/status` ostanejo nespremenjeni.
  - Datoteke: `backend/test/tasks.test.ts`
  - SK: SK1, SK2, SK3, SK4, SK5, SK6
  - Preverjanje: `npx vitest run test/tasks.test.ts` v `backend` – novi testi padejo (točka še ne obstaja), obstoječi so zeleni.
- [x] **T2.2 – Funkcija `parseDeadline` in končna točka.** `parseDeadline` (oblika `YYYY-MM-DD`, datum ob 12:00 UTC, primerjava nazaj z vhodom). Pred upravljalcem napak: 401 (`requireAuth`) → 400 (polja, enumi, ID-ji, rok) → 404 (`project.findFirst` z `projectScope`, `include: { members: true }`) → 403 (`managerId !== req.auth!.id`) → 400 (odgovorna oseba ni član) → `task.create` s `createdById: req.auth!.id` in `include` → 201 `taskItem(...)`. Sporočila v slovenščini kot v `plan.md` §2.
  - Datoteke: `backend/src/app.ts`
  - SK: SK1, SK2, SK3, SK4, SK5, SK6
  - Preverjanje: `npx vitest run test/tasks.test.ts` zeleno; nato `npm run lint -- --deny-warnings`, `npm run typecheck`, `npm test` v `backend` – vse zeleno.

## Skupina 3 – Podatkovni sloj na frontendu

Commit: `feat(frontend): add task creation to data provider`

- [x] **T3.1 – Tipa.** `Project.memberIds: string[]`; nov tip `NewTask` (`projectId`, `title`, `description`, `instructions`, `deadline`, `assigneeId`, `priority`, `status`).
  - Datoteke: `frontend/src/types/ui.ts`
  - SK: SK4
  - Preverjanje: `npm run typecheck` v `frontend`.
- [x] **T3.2 – Tip konteksta.** `createTask: (task: NewTask) => Promise<void>`.
  - Datoteke: `frontend/src/context/DataContext.ts`
  - SK: SK1, SK8
  - Preverjanje: `npm run typecheck` (javi manjkajočo implementacijo do T3.3).
- [x] **T3.3 – Implementacija v `DataProvider`.** Preslikava `priorityValue` (oznaka → enum) poleg `statusValue`; `apiRequest<Task>("/tasks", { method: "POST", body })` s številskima `projectId` in `assignedToId` ter enumoma; po uspehu vrnjena naloga na konec `data.tasks`; ob napaki brez `refresh()`, napaka gre naprej.
  - Datoteke: `frontend/src/context/DataProvider.tsx`
  - SK: SK1, SK8
  - Preverjanje: `npm run lint -- --deny-warnings`, `npm run typecheck`, `npm test` v `frontend` – zeleno (vedenje preverijo testi v T4.1).

## Skupina 4 – Obrazec za dodajanje naloge

Commit: `feat(frontend): save task form and show new tasks on board`

- [x] **T4.1 – Frontend testi (najprej).** `describe("TaskForm")` s 5 testi iz `plan.md` §5: le projekti, ki jih uporabnik vodi; le člani izbranega projekta (tudi po menjavi projekta); sporočilo namesto polj za uporabnika brez projektov; uspešna oddaja (`fetch` z `/api/tasks`, `POST`, pričakovano telo; `onClose` klican; nova kartica takoj v stolpcu »V teku«); napaka 400 (`role="alert"` s sporočilom, `onClose` ni klican, vneseni naslov ostane). Pravi `DataProvider`, `AuthContext.Provider`, `PreviewContext.Provider`, `vi.stubGlobal("fetch")` glede na URL in metodo; `TaskForm` in `KanbanBoard` izrisana šele po nalaganju podatkov.
  - Datoteke: `frontend/test/TaskForm.test.tsx` (nova)
  - SK: SK1, SK2, SK4, SK8
  - Preverjanje: `npx vitest run test/TaskForm.test.tsx` v `frontend` – testi padejo (komponenta še ne obstaja).
- [x] **T4.2 – Komponenta `TaskForm`.** Projekti, ki jih uporabnik vodi (`managerId === user.id`); brez njih sporočilo »Naloge dodaja vodja projekta. Ne vodite nobenega projekta.« in gumb »Zapri«; izbrani projekt (izbira → `action.project`, če ga vodi → prvi); »Dodeljeno« le člani izbranega projekta s prazno prvo možnostjo in `key` = ID projekta; ostala polja z obstoječimi oznakami, privzeta prioriteta »Srednja«, stanje `action.status || "Za opraviti"`, `UploadField` nespremenjen; oddaja prek `createTask`, nato `onClose()`; ob napaki `<p className="auth-error" role="alert">` (privzeto »Naloge ni bilo mogoče shraniti.«), obrazec ostane izrisan.
  - Datoteke: `frontend/src/components/tasks/TaskForm.tsx` (nova)
  - SK: SK1, SK2, SK4, SK8
  - Preverjanje: testi iz T4.1 razen prikaza na tabli zeleni.
- [x] **T4.3 – Povezava v dialog.** `PreviewProvider` za `kind: "task"` izriše `<TaskForm action={action} onClose={() => setAction(null)} />` namesto skupnega obrazca; iz `PreviewFields` se odstrani `case "task"`.
  - Datoteke: `frontend/src/components/common/PreviewProvider.tsx`, `frontend/src/components/common/PreviewFields.tsx`
  - SK: SK1, SK8
  - Preverjanje: `npm run typecheck` v `frontend`; delovanje v dialogu preveri ročni korak v T6.2.
- [x] **T4.4 – Nove naloge na tabli.** V `KanbanBoard` pomožna funkcija `withNewItems(current)` (prazen `current` → `sourceItems`, sicer `current` + naloge iz `sourceItems`, ki jih v njem ni) za `boardCards` in `base` v `moveTask`.
  - Datoteke: `frontend/src/components/tasks/KanbanBoard.tsx`
  - SK: SK1
  - Preverjanje: `npx vitest run test/TaskForm.test.tsx test/KanbanBoard.test.tsx` – vsi zeleni; nato `npm run lint -- --deny-warnings`, `npm run typecheck`, `npm test` v `frontend` – vse zeleno.

## Skupina 5 – Navodila v podrobnostih naloge

Commit: `feat(frontend): show task instructions and fix deadline year in details`

- [x] **T5.1 – Frontend testa (najprej).** `describe("TaskDetails")` z 2 testoma iz `plan.md` §5: prikaže opis in navodila podane naloge, vnaprej zapisanega besedila ni; rok je prikazan kot »20. 12. 2026«, ne »20. 12. 2026 2026«. `DataContext.Provider` z vrednostjo s praznimi podatki in `vi.fn()` funkcijami.
  - Datoteke: `frontend/test/TaskDetails.test.tsx` (nova)
  - SK: SK7
  - Preverjanje: `npx vitest run test/TaskDetails.test.tsx` v `frontend` – oba testa padeta.
- [x] **T5.2 – Prikaz navodil in roka.** Vnaprej zapisani odstavek pod »Navodila za delo« zamenja `<p>{task.instructions}</p>`; rok `{task.deadline}` brez dodanega » 2026« (odločitev 5).
  - Datoteke: `frontend/src/components/tasks/TaskDetails.tsx`
  - SK: SK7
  - Preverjanje: `npx vitest run test/TaskDetails.test.tsx` zeleno; nato `npm run lint -- --deny-warnings`, `npm run typecheck`, `npm test` v `frontend` – vse zeleno.

## Skupina 6 – Dopolnitve za agenta

Commit: `docs: add create flow and dialog test notes for agents`

- [x] **T6.1 – Skill `add-api-endpoint`.** Kratek razdelek »Create (POST)« iz `plan.md` §4.8 (201, brez optimistične posodobitve, element v `data` po uspehu, brez `refresh()` ob napaki, preverjanje z naloženim zapisom je 400 za 404/403). V angleščini.
  - Datoteke: `.claude/skills/add-api-endpoint/SKILL.md`
  - SK: –
  - Preverjanje: pregled uporabnika (zaščitena datoteka, urejanje zahteva potrditev).
- [x] **T6.2 – Skill `write-tests`.** Dve vrstici iz `plan.md` §4.8: `<dialog>.showModal()` v jsdom ne obstaja (obrazce iz `PreviewProvider` testiraj kot komponento); `fetch` za teste s pravim `DataProvider` odgovarja glede na URL in metodo. V angleščini.
  - Datoteke: `.claude/skills/write-tests/SKILL.md`
  - SK: –
  - Preverjanje: pregled uporabnika.
- [x] **T6.3 – `AGENTS.md`.** V »Structure« vrstica o modalnih obrazcih (`PreviewProvider.tsx`, `PreviewFields.tsx`, `usePreview().open({ kind })`, obrazec naloge v `TaskForm.tsx`) in o lastni kopiji nalog v `KanbanBoard`; v vrstici o seedu, kdo vodi projekte (`luka.kovac` vodi vse štiri in je njihov član, `neza.pirc` nobenega).
  - Datoteke: `AGENTS.md`
  - SK: –
  - Preverjanje: pregled uporabnika; `CLAUDE.md` (`@AGENTS.md`) ostane nespremenjen.

## Skupina 7 – Zaključno preverjanje

Commit: `docs(specs): mark task assignment tasks as verified`

- [x] **T7.1 – Celotno preverjanje.** V `backend` in `frontend`: `npm run lint -- --deny-warnings`, `npm run typecheck`, `npm test`; obstoječi testi nespremenjeni.
  - Datoteke: –
  - SK: SK9
  - Preverjanje: vsi ukazi zeleni, rezultati sporočeni uporabniku.
- [x] **T7.2 – Ročno preverjanje v brskalniku** (lokalna baza s seed podatki, oba dela zagnana, koraki 1–6 iz `plan.md` §5): `luka.kovac` vidi štiri projekte in le člane izbranega projekta; prazen obrazec ostane odprt s sporočilom; nova naloga za Ano se takoj pokaže v stolpcu svojega stanja (tudi iz gumba »+« v stolpcu »V teku« in na strani projekta); `ana.novak` vidi nalogo in v podrobnostih njena navodila in rok brez podvojenega leta, namesto polj vidi sporočilo; `neza.pirc` vidi sporočilo; pri ustavljenem backendu obrazec ostane odprt z vnesenimi podatki in sporočilom.
  - Datoteke: –
  - SK: SK1, SK2, SK3, SK4, SK7, SK8
  - Preverjanje: izvedeno 7. 12. 2026 z avtomatiziranim brskalnikom (Edge prek Playwright, skripta izven repozitorija) na lokalni bazi, na zahtevo uporabnika; nedosegljiv backend simuliran z odgovorom 502 za `POST /api/tasks`; vsi koraki uspešni.
- [ ] **T7.3 – Pull request** (po commitu skupine 7 in potrditvi uporabnika; ni commit): `git push` veje, PR prek GitHub MCP (`create_pull_request`) v `MikiTsa/RIRS-Projekt` `main` (ne v upstream); opis v slovenščini: orodje in model, število popravkov agenta in ročnih posegov (poda uporabnik), kaj je bilo dodano v `AGENTS.md` ali skille in zakaj (skupina 6, odločitev 6 v `plan.md`), kako sta bila uporabljena skilla `add-api-endpoint` in `write-tests`.
  - Datoteke: –
  - SK: SK9
  - Preverjanje: cevovod (lint, build, test) na PR zelen; pregled uporabnika.

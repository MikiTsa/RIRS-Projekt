# 001 – Tehnični načrt: Shranjevanje statusa nalog na Kanban tabli

- **Specifikacija:** `docs/specs/001-kanban-status/spec.md` (zahteve 1–6, SK1–SK10)
- **Uporabniška zgodba:** US-03 (`docs/05-uporabniske-zgodbe.md`)
- **Prebrano pred načrtom:** `docs/07-pregled-projekta.md` (US-03), `docs/03-podatkovni-model.md`, `backend/prisma/schema.prisma`, `docs/adr/0007-rest.md`, `backend/src/app.ts`, `backend/src/auth.ts`, `frontend/src/components/tasks/KanbanBoard.tsx`, `frontend/src/pages/KanbanPage.tsx`, `frontend/src/pages/ProjectDetailsPage.tsx`, `frontend/src/context/*`, `frontend/src/types/ui.ts`, obstoječi testi, `backend/prisma/seed.ts`.

## 1. Pristop

Danes `KanbanBoard` premakne kartico le v lokalnem stanju (`cards`), backend pa nima končne točke za spremembo statusa. Načrt:

1. **Backend:** nova končna točka `PATCH /api/tasks/:id/status`, ki preveri prijavo, veljavnost statusa, vidnost naloge (član projekta) in pravico (naloga je dodeljena prijavljenemu uporabniku), nato shrani `Task.status`. Odgovor ima enako obliko kot naloga v `/api/bootstrap`.
2. **Podatek o izvajalcu:** naloga v `/api/bootstrap` (in v odgovoru nove točke) dobi polje `assigneeId`, da frontend ve, katere kartice sme prijavljeni uporabnik premikati.
3. **Frontend:** `DataProvider` dobi funkcijo `updateTaskStatus` (po vzoru `toggleDailyTask`). `KanbanBoard` ob premiku med stolpci kartico takoj premakne (optimistično), pokliče `updateTaskStatus`, ob napaki kartico vrne v prejšnji stolpec in prikaže sporočilo. Kartice tujih in nedodeljenih nalog nimajo kontrol za premik.
4. **Brez sprememb podatkovnega modela:** `Task.status` in `TaskStatus` (`TODO`, `IN_PROGRESS`, `DONE`) že obstajata; ni migracije, ni nove knjižnice, ni nove arhitekturne odločitve (REST po ADR-0007), zato **ni novega ADR**.

### Datoteke

| Datoteka | Sprememba | Zahteve / SK |
|---|---|---|
| `backend/src/app.ts` | funkciji `taskScope` in `taskItem` (izvlečeni iz `/api/bootstrap`, `taskItem` doda `assigneeId`); nova točka `PATCH /api/tasks/:id/status` | Z2, Z3, Z6; SK1, SK4–SK7 |
| `backend/test/tasks.test.ts` (nova) | testi nove točke | SK1, SK4–SK7, SK10 |
| `frontend/src/types/ui.ts` | `Task.assigneeId: string \| null` | Z5; SK4 |
| `frontend/src/context/DataContext.ts` | `updateTaskStatus` v tipu konteksta | Z3, Z4 |
| `frontend/src/context/DataProvider.tsx` | implementacija `updateTaskStatus` | Z3, Z4; SK1, SK8 |
| `frontend/src/components/tasks/KanbanBoard.tsx` | shranjevanje ob premiku, povrnitev in sporočilo ob napaki, skrite kontrole za tuje kartice | Z1, Z4, Z5; SK1, SK4, SK8, SK9 |
| `frontend/test/KanbanBoard.test.tsx` (nova) | testi table s pravim `DataProvider` in nadomeščenim `fetch` | SK1, SK4, SK8, SK9, SK10 |

Ne spreminjamo: `schema.prisma`, migracij, `seed.ts`, `.github/workflows/`, `package.json`, konfiguracije orodij, `KanbanPage.tsx`, `ProjectDetailsPage.tsx` (obe že uporabljata `KanbanBoard`, zato Z1 velja za obe strani brez sprememb).

## 2. API pogodba

### `PATCH /api/tasks/:id/status`

- **Avtentikacija:** `Authorization: Bearer <JWT>` (`requireAuth`).
- **Parameter poti:** `id` – številčni ID naloge v bazi (`Task.id`, na frontendu `task.databaseId`, ne `WIT-001`).
- **Telo zahteve** (JSON, vrednost enuma iz baze, kot `role` pri `/api/auth/register`):

```json
{ "status": "IN_PROGRESS" }
```

Dovoljene vrednosti: `TODO`, `IN_PROGRESS`, `DONE`.

- **Vrstni red preverjanj in odgovori:**

| # | Pogoj | Koda | Telo | SK |
|---|---|---|---|---|
| 1 | ni žetona ali je neveljaven | 401 | `{ "message": "Za dostop se morate prijaviti." }` (obstoječe sporočilo iz `requireAuth`) | SK7 |
| 2 | `id` ni celo število ali `status` ni eden od `TODO`, `IN_PROGRESS`, `DONE` (tudi manjkajoč ali slovenska oznaka) | 400 | `{ "message": "Neveljavna naloga ali status." }` | SK6 |
| 3 | naloga ne obstaja **ali** je uporabnik ne vidi (ni član projekta; vodja projekta vidi svoje projekte; vodja podjetja vidi vse) | 404 | `{ "message": "Naloge ni mogoče najti." }` | SK5 |
| 4 | naloga je vidna, a ni dodeljena prijavljenemu uporabniku (dodeljena drugemu ali nikomur), ne glede na vlogo | 403 | `{ "message": "Status lahko spremeni le oseba, ki ji je naloga dodeljena." }` | SK4 |
| 5 | uspeh: status shranjen | 200 | posodobljena naloga v obliki iz `/api/bootstrap` | SK1, SK2, SK3 |
| – | napaka baze ali strežnika (obstoječi `app.use((error, …))`) | 500 | `{ "message": "Prišlo je do napake na strežniku." }` | SK8 |

Pri 400, 403 in 404 se status v bazi ne spremeni (`prisma.task.update` se ne pokliče). 404 se vrne tudi za naloge, ki obstajajo, a jih uporabnik ne vidi, zato odgovor ne razkrije njihovega obstoja (SK5).

- **Primer odgovora 200** (oblika enaka elementu `tasks` v `/api/bootstrap`, `status` je slovenska oznaka):

```json
{
  "id": "WIT-002",
  "databaseId": 2,
  "projectId": "1",
  "title": "Oblikovanje pregleda projekta",
  "description": "Delo na nalogi: Oblikovanje pregleda projekta.",
  "instructions": "Upoštevajte potrjena projektna izhodišča.",
  "project": "Prenova spletne strani",
  "status": "Opravljeno",
  "priority": "Visoka",
  "assignee": "AN",
  "assigneeId": "2",
  "name": "Ana Novak",
  "deadline": "9. 11. 2026",
  "duration": "0 min",
  "comments": 0
}
```

### Sprememba obstoječe `GET /api/bootstrap`

Vsaka naloga v `tasks` dobi novo polje `assigneeId`: `String(task.assignedToId)` ali `null` za nedodeljeno nalogo. Druga polja ostanejo enaka (dodajanje polja ne zlomi obstoječih odjemalcev). Potrebno za Z5/SK4 (vmesnik).

## 3. Spremembe v backendu (`backend/src/app.ts`)

1. **`taskScope(user)`** poleg `projectScope`: vrne `{}` za `COMPANY_MANAGER`, sicer `{ project: projectScope(user) }`. Uporabi se v `/api/bootstrap` (zamenja obstoječi izraz v `prisma.task.findMany`) in v novi točki, tako da je pravilo vidnosti nalog zapisano enkrat.
2. **`taskItem(task)`**: preslikava naloge iz `/api/bootstrap` (vrstica `tasks.map(...)`) se premakne v funkcijo in dobi `assigneeId`. Tip parametra: naloga z `include: { project: true, assignedTo: true, timeEntries: true }` (`Prisma.TaskGetPayload<…>` iz generiranega klienta; preveri `npm run typecheck`). `/api/bootstrap` jo uporabi namesto vgrajene preslikave.
3. **Nova točka** za obstoječimi in pred upravljalcem napak (Express 5 posreduje napake asinhronih funkcij, brez `try/catch`):
   - `id = Number(req.params.id)`, `status = req.body.status`;
   - 400, če `!Number.isInteger(id)` ali `!Object.values(TaskStatus).includes(status)`;
   - `prisma.task.findFirst({ where: { id, ...taskScope(req.auth!) } })` → 404, če ni rezultata;
   - 403, če `task.assignedToId !== req.auth!.id` (pokrije tudi `null`);
   - `prisma.task.update({ where: { id }, data: { status }, include: { project: true, assignedTo: true, timeEntries: true } })` → `res.json(taskItem(updated))`.
4. Brez komentarjev v kodi; sporočila v slovenščini; uvozi z `.js`.

Napredek projekta na nadzorni plošči (`progress` v `/api/bootstrap`) se že računa iz `Task.status` v bazi, zato po shranjevanju in ponovnem nalaganju pokaže nov napredek (Z6) brez dodatnih sprememb.

## 4. Spremembe v frontendu

1. **`types/ui.ts`:** `Task` dobi `assigneeId: string | null`.
2. **`DataContext.ts`:** tip konteksta dobi `updateTaskStatus: (databaseId: number, status: Task["status"]) => Promise<void>`.
3. **`DataProvider.tsx`:** po vzoru `toggleDailyTask`:
   - preslikava oznaka → enum (`"Za opraviti"` → `TODO`, `"V teku"` → `IN_PROGRESS`, `"Opravljeno"` → `DONE`), ker backend sprejema vrednosti enuma;
   - optimistično posodobi `data.tasks` (status naloge z `databaseId`), da imajo druge strani in ponovno odprta tabla nov status;
   - `apiRequest` na pot `/tasks/${databaseId}/status` z `method: "PATCH"` in telesom `JSON.stringify({ status })`;
   - ob napaki `await refresh()` (podatki iz baze) in napako vrže naprej.
4. **`KanbanBoard.tsx`:**
   - `const { user } = useAuth()`; kartico sme premikati, če `task.assigneeId !== null && task.assigneeId === user?.id`;
   - za kartice, ki jih uporabnik ne sme premikati (Z5, SK4): `draggable={false}`, brez ročice za vlečenje in brez menija »Premakni kartico« (izbira stolpca, gumba navzgor/navzdol); `moveTask` take kartice ne premakne niti pri spustu;
   - ob premiku med stolpci (vlečenje z miško, puščici levo/desno, izbira v meniju – vsi gredo skozi `moveTask`) se zapomni prejšnji status, kartica se takoj prikaže v novem stolpcu (SK1), nato `updateTaskStatus(task.databaseId, status)`;
   - ob napaki se kartica vrne v prejšnji stolpec, nad tablo se prikaže `<p role="alert">` s sporočilom iz backenda (slovensko; privzeto »Statusa naloge ni bilo mogoče shraniti.«) z obstoječim razredom (npr. `empty-preview` kot na `ProjectsPage`, brez novega CSS) (SK8); sporočilo izgine ob naslednjem uspešnem premiku;
   - premik znotraj istega stolpca (vrstni red) ne kliče API-ja (izven obsega, ostane v brskalniku);
   - oznake stolpcev ostanejo »Za opraviti«, »V teku«, »Opravljeno« (Z1, SK9).

`KanbanPage` in `ProjectDetailsPage` se ne spremenita; obe uporabljata isto komponento.

## 5. Testi in preverjanje

Testi po skillu `write-tests`; imena `describe`/`it` v slovenščini; brez prave baze in omrežja.

### Backend – `backend/test/tasks.test.ts` (`describe("PATCH /api/tasks/:id/status")`)

Mock Prisma: `task: { findFirst, update }`. Žetoni s `createToken` (zaposleni, vodja projekta, vodja podjetja).

| Test (`it`) | Pričakovano | SK |
|---|---|---|
| brez žetona vrne 401 | 401, `update` ni klican | SK7 |
| zavrne neveljaven status (`"ARHIVIRANO"`, manjkajoč, oznaka `"V teku"`) | 400, `findFirst` in `update` nista klicana | SK6 |
| zavrne neštevilčen ID naloge (`/api/tasks/abc/status`) | 400 | SK6 |
| nalogo, ki ne obstaja ali je uporabnik ne vidi, zavrne kot neobstoječo | 404; `findFirst` klican z `where: { id: 5, project: { members: { some: { userId: 3 } } } }`; `update` ni klican | SK5 |
| zavrne spremembo naloge, dodeljene drugemu uporabniku | 403, `update` ni klican | SK4 |
| zavrne spremembo nedodeljene naloge | 403, `update` ni klican | SK4 |
| vodji podjetja, ki mu naloga ni dodeljena, zavrne spremembo | 403 (pravilo velja za vse vloge) | SK4 |
| shrani nov status naloge, dodeljene prijavljenemu uporabniku | 200; `update` klican z `where: { id: 5 }`, `data: { status: "IN_PROGRESS" }`; telo ima `status: "V teku"`, `databaseId: 5`, `assigneeId: "3"` | SK1 |
| vodja projekta lahko spremeni status svoje naloge | 200 | SK1 (Z2: vse vloge) |

### Frontend – `frontend/test/KanbanBoard.test.tsx` (`describe("KanbanBoard")`)

Izris: `AuthContext.Provider` (prijavljen uporabnik), pravi `DataProvider`, `PreviewContext.Provider` (`open: vi.fn()`); `fetch` nadomeščen z `vi.stubGlobal` in odgovarja glede na URL (`/api/bootstrap` s tremi nalogami: lastna, tuja, nedodeljena; `/api/tasks/:id/status` uspeh ali napaka). Premik se sproži z izbiro v meniju »Stolpec naloge …« (`fireEvent.change`), ker jsdom ne podpira `elementFromPoint`, ki ga uporablja vlečenje.

| Test (`it`) | Pričakovano | SK |
|---|---|---|
| prikaže stolpce Za opraviti, V teku, Opravljeno in naloge v stolpcu njihovega statusa | trije naslovi stolpcev, vsaka kartica v svojem stolpcu | SK9 |
| premik svoje naloge takoj prikaže kartico v novem stolpcu in shrani status | kartica v novem stolpcu; `fetch` klican z `"/api/tasks/<id>/status"`, `method: "PATCH"`, telo `{"status":"IN_PROGRESS"}` | SK1 |
| ob neuspešnem shranjevanju vrne kartico v prejšnji stolpec in prikaže napako | odgovor 403 s sporočilom → kartica v prvotnem stolpcu, `role="alert"` s tem sporočilom | SK8 |
| kartica tuje ali nedodeljene naloge nima možnosti premika | brez ročice in brez izbire stolpca za ti kartici | SK4 (vmesnik) |

### Ročno preverjanje (SK2, SK3, Z6 in vlečenje z miško)

Lokalna baza s seed podatki, oba dela zagnana:
1. Prijava `ana.novak@workit.si`, »Tabla Kanban«: nalogo »Oblikovanje pregleda projekta« (Prenova spletne strani) povleci iz »V teku« v »Opravljeno« → takoj v novem stolpcu (SK1); osvežitev strani → še vedno v »Opravljeno« (SK2).
2. Kartica »Pregled strukture navigacije« (dodeljena Maji) nima ročice in menija za premik (SK4).
3. Prijava `maja.sever@workit.si` (članica istega projekta) → naloga v »Opravljeno« (SK3); napredek projekta »Prenova spletne strani« na nadzorni plošči se poveča (Z6).
4. Ustavljen backend in premik → kartica se vrne, prikaže se sporočilo (SK8).

### Zaključno (SK10)

V `backend` in `frontend`: `npm run lint -- --deny-warnings`, `npm run typecheck`, `npm test` – vse zeleno; obstoječi testi se ne spreminjajo. Nato PR v `MikiTsa/RIRS-Projekt` `main`, cevovod (lint, build, test) zelen.

## 6. Tveganja

| Tveganje | Ukrep |
|---|---|
| `KanbanBoard` ima svojo kopijo nalog (`cards`) poleg `data.tasks`; `refresh()` ob napaki ne posodobi table. | Tabla kartico ob napaki vrne sama (iz zapomnjenega prejšnjega statusa); test SK8 to preveri. |
| Hitri zaporedni premiki iste kartice: neuspeh prvega lahko kartico vrne v zastarel status. | Sprejemljivo za MVP; po osvežitvi strani je stanje iz baze. |
| `findFirst` in `update` nista atomarna (izvajalec bi se lahko vmes spremenil). | Spreminjanja izvajalca v aplikaciji še ni (US-02 ne deluje); sprejemljivo. |
| Izvleček `taskItem`/`taskScope` iz `/api/bootstrap` lahko pokvari obstoječi odgovor (zanj ni testov). | Preslikava se premakne nespremenjena (le novo polje); test uspeha preveri obliko; ročni pregled strani. |
| Vlečenja z miško ni mogoče testirati v jsdom. | Vse poti premika gredo skozi `moveTask`; test prek menija, vlečenje ročno. |
| V seed podatkih ni nedodeljene naloge. | Nedodeljena naloga je pokrita z avtomatskimi testi (backend in frontend). |
| Napredek na nadzorni plošči se v isti seji (brez ponovnega nalaganja) ne posodobi. | Spec (Z6) zahteva prikaz ob nalaganju/osvežitvi; ni dodatnega klica. |

## 7. Odprta vprašanja – odločitve

1. **Premik znotraj stolpca pri tujih karticah:** kartice, ki jih uporabnik ne sme premikati, nimajo **nobene** kontrole za premik (ne ročice, ne izbire stolpca, ne gumbov navzgor/navzdol in niso vlečljive). Odločeno: da.
2. **`docs/07-pregled-projekta.md` se ne spreminja:** je pregled projekta ob prevzemu (stanje ob commitu `45f1ae4`). Namesto tega `AGENTS.md` (razdelek o dokumentaciji) dobi vrstico, da 07 opisuje stanje ob prevzemu, funkcionalnosti, dokončane po tem, pa so v `docs/specs/`.
3. **Telo zahteve z vrednostjo enuma** (`{ "status": "IN_PROGRESS" }`), kot predpisuje skill `add-api-endpoint`; preslikava oznaka → enum je v `DataProvider`. Odločeno: ostane enum.

## 8. Uporabljeni skilli

| Skill | Za kaj |
|---|---|
| `add-api-endpoint` | Pogodba (PATCH na `/api/tasks/:id/status`, vrstni red 401 → 400 → 404 → 403 → 200, enum na vhodu, oblika iz `/api/bootstrap` na izhodu), umestitev točke pred upravljalcem napak, izvleček preslikave v funkcijo (`taskItem`), vidnost v `where` (`taskScope` na osnovi `projectScope`), frontend povezava (`types/ui.ts` → `DataContext` → `DataProvider` po vzoru `toggleDailyTask` → komponenta prikaže napako), zaključno preverjanje in kljukanje v `tasks.md`. |
| `write-tests` | `backend/test/tasks.test.ts` (supertest, `vi.hoisted` + `vi.mock("../src/db.js")`, žetoni s `createToken`, preverjanje `where` in neklicanega `update` pri zavrnitvah) in `frontend/test/KanbanBoard.test.tsx` (Testing Library, `vi.stubGlobal("fetch")`, konteksti prek providerjev, `fireEvent`); en test za vsak SK, uspeh in zavrnitev za vsako pravilo. |

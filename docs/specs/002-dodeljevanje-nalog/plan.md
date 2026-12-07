# 002 – Tehnični načrt: Dodeljevanje nalog in navodil

- **Specifikacija:** `docs/specs/002-dodeljevanje-nalog/spec.md` (zahteve 1–7, SK1–SK9)
- **Uporabniška zgodba:** US-02 (`docs/05-uporabniske-zgodbe.md`)
- **Prebrano pred načrtom:** `docs/07-pregled-projekta.md` (US-02), `backend/prisma/schema.prisma`, `docs/adr/0007-rest.md`, `backend/src/app.ts`, `backend/src/auth.ts`, `backend/prisma/seed.ts`, `frontend/src/components/common/PreviewProvider.tsx`, `frontend/src/components/common/PreviewFields.tsx`, `frontend/src/components/tasks/TaskDetails.tsx`, `frontend/src/components/tasks/KanbanBoard.tsx`, `frontend/src/pages/ProjectDetailsPage.tsx`, `frontend/src/context/*`, `frontend/src/types/*`, obstoječi testi (`backend/test/*`, `frontend/test/*`), skilla `add-api-endpoint` in `write-tests`, `docs/specs/001-kanban-status/`.

## 1. Pristop

Danes obrazec »Dodaj nalogo« (`case "task"` v `PreviewFields`) nima lastne oddaje: skupni obrazec v `PreviewProvider` se ob potrditvi samo zapre. Backend nima končne točke za ustvarjanje naloge, `TaskDetails` pa pod »Navodila za delo« prikaže vnaprej zapisano besedilo. Načrt:

1. **Backend:** nova končna točka `POST /api/tasks`, ki preveri prijavo, obvezne in veljavne podatke, vidnost projekta, pravico (prijavljeni uporabnik je vodja projekta, `Project.managerId`) in članstvo odgovorne osebe v projektu, nato nalogo shrani z `createdById` = prijavljeni uporabnik. Odgovor 201 ima enako obliko kot naloga v `/api/bootstrap` (`taskItem`).
2. **Člani projekta:** projekt v `/api/bootstrap` dobi polje `memberIds`, da obrazec ve, katere osebe sme ponuditi za izbrani projekt (Z3). Danes `members` vsebuje le začetnice.
3. **Frontend:** `DataProvider` dobi `createTask`. Nova komponenta `TaskForm` (obrazec za `kind: "task"`) ponudi le projekte, ki jih uporabnik vodi, in le člane izbranega projekta, ob uspehu se zapre, ob napaki ostane odprta s sporočilom. `KanbanBoard` doda nove naloge iz podatkov v svojo kopijo kartic, da je nova naloga takoj vidna. `TaskDetails` prikaže `task.instructions`.
4. **Brez sprememb podatkovnega modela:** `Task` že ima `instructions`, `deadline`, `assignedToId`, `createdById`, privzeti `priority = MEDIUM` in `status = TODO`; ni migracije, ni nove knjižnice, ni nove arhitekturne odločitve (REST po ADR-0007), zato **ni novega ADR**.

### Datoteke

| Datoteka | Sprememba | Zahteve / SK |
|---|---|---|
| `backend/src/app.ts` | `memberIds` v projektu iz `/api/bootstrap`; funkcija `parseDeadline`; nova točka `POST /api/tasks` | Z1–Z3, Z5; SK1–SK6 |
| `backend/test/tasks.test.ts` | nov `describe("POST /api/tasks")` (isti topic »naloge«, obstoječi testi ostanejo) | SK1–SK6, SK9 |
| `frontend/src/types/ui.ts` | `Project.memberIds: string[]`; nov tip `NewTask` | Z3 |
| `frontend/src/context/DataContext.ts` | `createTask` v tipu konteksta | Z5, Z6 |
| `frontend/src/context/DataProvider.tsx` | implementacija `createTask` | Z5, Z6; SK1, SK8 |
| `frontend/src/components/tasks/TaskForm.tsx` (nova) | obrazec za dodajanje naloge z lastno oddajo | Z2–Z6; SK1, SK2, SK4, SK8 |
| `frontend/src/components/common/PreviewProvider.tsx` | za `kind: "task"` izriše `TaskForm` namesto skupnega obrazca | Z5, Z6 |
| `frontend/src/components/common/PreviewFields.tsx` | odstranjen `case "task"` (premaknjen v `TaskForm`) | – |
| `frontend/src/components/tasks/KanbanBoard.tsx` | nove naloge iz `sourceItems` se dodajo kopiji `cards` | Z5; SK1 |
| `frontend/src/components/tasks/TaskDetails.tsx` | navodila naloge namesto vnaprej zapisanega besedila; rok brez podvojenega leta (odločitev 5) | Z7; SK7 |
| `frontend/test/TaskForm.test.tsx` (nova) | testi obrazca s pravim `DataProvider` in nadomeščenim `fetch` | SK1, SK2, SK4, SK8, SK9 |
| `frontend/test/TaskDetails.test.tsx` (nova) | test prikaza navodil in roka | SK7, SK9 |
| `AGENTS.md`, `.claude/skills/add-api-endpoint/SKILL.md`, `.claude/skills/write-tests/SKILL.md` | dopolnitve iz odločitve 6 | – |

Ne spreminjamo: `schema.prisma`, migracij, `seed.ts`, `.github/workflows/`, `package.json`, konfiguracije orodij, `UploadField` (priloge so izven obsega), obrazca `daily-task` (US-06), `ProjectSelect`/`PersonSelect` v `PreviewFields` (uporabljajo ju drugi obrazci), `KanbanPage.tsx`, `ProjectDetailsPage.tsx` (gumbi »Dodaj nalogo« že odprejo `{ kind: "task", status?, project? }`), `docs/07-pregled-projekta.md`.

## 2. API pogodba

### `POST /api/tasks`

- **Avtentikacija:** `Authorization: Bearer <JWT>` (`requireAuth`).
- **Telo zahteve** (JSON; ID-ji kot števila, enumi kot vrednosti iz baze, rok kot `YYYY-MM-DD` iz `<input type="date">`):

```json
{
  "projectId": 1,
  "title": "Priprava kontrolnega seznama",
  "description": "",
  "instructions": "Preverite kontrast barv in velikost pisave.",
  "deadline": "2026-12-20",
  "assignedToId": 2,
  "priority": "HIGH",
  "status": "TODO"
}
```

| Polje | Obvezno | Pravilo |
|---|---|---|
| `projectId` | da | pozitivno celo število (`Number(...)`) |
| `title` | da | niz, po `trim()` ni prazen; shrani se obrezan |
| `instructions` | da | niz, po `trim()` ni prazen; shrani se obrezan |
| `deadline` | da | niz `YYYY-MM-DD` in veljaven koledarski datum (`2026-02-30` je neveljaven); shrani se kot `YYYY-MM-DDT12:00:00Z` kot v `seed.ts` |
| `assignedToId` | da | pozitivno celo število; član projekta (preverjanje 5) |
| `description` | ne | niz; prazen ali manjkajoč → `null` |
| `priority` | ne | `LOW`, `MEDIUM`, `HIGH`; manjka → `MEDIUM` (»Srednja«) |
| `status` | ne | `TODO`, `IN_PROGRESS`, `DONE`; manjka → `TODO` (»Za opraviti«) |

- **Vrstni red preverjanj in odgovori:**

| # | Pogoj | Koda | Telo | SK |
|---|---|---|---|---|
| 1 | ni žetona ali je neveljaven | 401 | `{ "message": "Za dostop se morate prijaviti." }` (obstoječe sporočilo iz `requireAuth`) | SK6 |
| 2 | kršeno katero od pravil polj zgoraj (manjka naslov, navodila, rok ali odgovorna oseba; neveljaven rok, prioriteta, stanje ali ID; slovenska oznaka namesto enuma) | 400 | `{ "message": "Naslov, navodila za delo, veljaven rok in odgovorna oseba so obvezni." }` | SK3 |
| 3 | projekt ne obstaja **ali** ga uporabnik ne vidi (`projectScope`) | 404 | `{ "message": "Projekta ni mogoče najti." }` | SK5 |
| 4 | projekt je viden, a ga prijavljeni uporabnik ne vodi (`managerId !== req.auth!.id`), ne glede na vlogo (tudi član projekta in vodja podjetja) | 403 | `{ "message": "Nalogo lahko doda le vodja tega projekta." }` | SK2 |
| 5 | odgovorna oseba ni član projekta | 400 | `{ "message": "Odgovorna oseba mora biti član projekta." }` | SK4 |
| 6 | uspeh: naloga shranjena, `createdById` = prijavljeni uporabnik | 201 | nova naloga v obliki iz `/api/bootstrap` | SK1 |
| – | napaka baze ali strežnika (obstoječi `app.use((error, …))`) | 500 | `{ "message": "Prišlo je do napake na strežniku." }` | SK8 |

Pri 400, 403 in 404 se nič ne shrani (`prisma.task.create` se ne pokliče); pri 400 iz koraka 2 se tudi `prisma.project.findFirst` ne pokliče. Preverjanje 5 je za 403, ker potrebuje naložen projekt; tako tudi nekdo brez pravice ne izve ničesar o članih projekta.

- **Primer odgovora 201** (oblika enaka elementu `tasks` v `/api/bootstrap`, oznake v slovenščini):

```json
{
  "id": "WIT-009",
  "databaseId": 9,
  "projectId": "1",
  "title": "Priprava kontrolnega seznama",
  "description": "",
  "instructions": "Preverite kontrast barv in velikost pisave.",
  "project": "Prenova spletne strani",
  "status": "Za opraviti",
  "priority": "Visoka",
  "assignee": "AN",
  "assigneeId": "2",
  "name": "Ana Novak",
  "deadline": "20. 12. 2026",
  "duration": "0 min",
  "comments": 0
}
```

### Sprememba obstoječe `GET /api/bootstrap`

Vsak projekt v `projects` dobi novo polje `memberIds`: `project.members.map(({ userId }) => String(userId))` (`members` je v poizvedbi že vključen). Druga polja ostanejo enaka (dodajanje polja ne zlomi obstoječih odjemalcev). Potrebno za Z3 (obrazec ponudi le člane izbranega projekta). Osebe za izbiro obrazec vzame iz `data.people` (po `id`); vodja projekta v `people` že vidi vse člane projektov, ki jih vodi.

## 3. Spremembe v backendu (`backend/src/app.ts`)

1. **`/api/bootstrap`:** v preslikavi projekta novo polje `memberIds` (glej §2).
2. **`parseDeadline(value: unknown): Date | null`** poleg `formatDate`: vrne `null`, če `value` ni niz oblike `/^\d{4}-\d{2}-\d{2}$/`; sicer `new Date(`${value}T12:00:00Z`)` in vrne datum le, če `toISOString().slice(0, 10) === value` (JavaScript datum `2026-02-30` prevali v marec, zato ta primerjava).
3. **Nova točka** `app.post("/api/tasks", requireAuth, …)` za obstoječimi točkami in pred upravljalcem napak (Express 5 posreduje napake asinhronih funkcij, brez `try/catch`):
   - `projectId = Number(req.body?.projectId)`, `assignedToId = Number(req.body?.assignedToId)`, `title`, `instructions` obrezana (le če sta niza), `deadline = parseDeadline(req.body?.deadline)`, `priority = req.body?.priority ?? Priority.MEDIUM`, `status = req.body?.status ?? TaskStatus.TODO`;
   - 400 (korak 2), če ID-ja nista pozitivni celi števili, `title` ali `instructions` prazen, `deadline` `null`, `priority` ni v `Object.values(Priority)` ali `status` ni v `Object.values(TaskStatus)`;
   - `prisma.project.findFirst({ where: { id: projectId, ...projectScope(req.auth!) }, include: { members: true } })` → 404, če ni rezultata;
   - 403, če `project.managerId !== req.auth!.id`;
   - 400 (korak 5), če `!project.members.some((member) => member.userId === assignedToId)`;
   - `prisma.task.create({ data: { title, description, instructions, deadline, priority, status, projectId, assignedToId, createdById: req.auth!.id }, include: { project: true, assignedTo: true, timeEntries: true } })` → `res.status(201).json(taskItem(created))`.
4. Brez komentarjev v kodi; sporočila v slovenščini; uvozi z `.js`; brez `any`.

## 4. Spremembe v frontendu

1. **`types/ui.ts`:** `Project` dobi `memberIds: string[]`. Nov tip `NewTask` (vrednosti, kot jih ima obrazec): `{ projectId: string; title: string; description: string; instructions: string; deadline: string; assigneeId: string; priority: Task["priority"]; status: Task["status"] }`.
2. **`DataContext.ts`:** tip konteksta dobi `createTask: (task: NewTask) => Promise<void>`.
3. **`DataProvider.tsx`:**
   - nova preslikava `priorityValue` (»Nizka« → `LOW`, »Srednja« → `MEDIUM`, »Visoka« → `HIGH`) poleg obstoječe `statusValue`;
   - `createTask`: `apiRequest<Task>("/tasks", { method: "POST", body: JSON.stringify({ projectId: Number(task.projectId), title, description, instructions, deadline, assignedToId: Number(task.assigneeId), priority: priorityValue[...], status: statusValue[...] }) })`, nato vrnjeno nalogo doda na konec `data.tasks`;
   - ni optimistične posodobitve (ID dodeli strežnik), zato ob napaki ni `refresh()`: napaka gre naprej v obrazec (odstopanje od skilla, glej §7, odločitev 6);
   - števec nalog in napredek projekta se ne posodobita do ponovnega nalaganja (odločitev 4).
4. **`components/tasks/TaskForm.tsx` (nova)**, `export default function TaskForm({ action, onClose }: { action: PreviewAction; onClose: () => void })`:
   - `projects = data.projects.filter((project) => project.managerId === user?.id)` (Z4);
   - če je seznam prazen: namesto polj `<p className="preview-intro">Naloge dodaja vodja projekta. Ne vodite nobenega projekta.</p>` in noga z gumbom »Zapri« (Z4, SK2 v vmesniku);
   - izbrani projekt: izbira uporabnika (stanje `projectId`), sicer `action.project`, če ga uporabnik vodi, sicer prvi projekt, ki ga vodi (izpeljano ob izrisu, zato deluje tudi, če se podatki naložijo kasneje);
   - polja z obstoječimi oznakami in razredi iz `case "task"`: »Naslov naloge«, »Opis«, »Projekt« (nadzorovan `select`, `value` = ID projekta), »Dodeljeno« (le `data.people`, katerih `id` je v `memberIds` izbranega projekta, prva možnost prazna »Izberite odgovorno osebo«; `key` = ID projekta, da se ob menjavi projekta izbira ponastavi), »Prioriteta« (privzeto »Srednja«), »Rok« (`type="date"`), »Stanje« (privzeto `action.status || "Za opraviti"`), »Navodila za delo«, `<UploadField />` nespremenjen;
   - oddaja: `preventDefault`, vrednosti iz `FormData`, `await createTask(...)`, nato `onClose()` (Z5); ob napaki `<p className="auth-error" role="alert">` s sporočilom iz backenda (privzeto »Naloge ni bilo mogoče shraniti.«), obrazec ostane izrisan, zato vnesene vrednosti ostanejo (Z6, SK8);
   - noga kot v `PreviewProvider` (»Prekliči«, »Potrdi«), obrazec `className="preview-form" noValidate`.
5. **`PreviewProvider.tsx`:** v verigi pogojev `action.kind === "task" ? <TaskForm action={action} onClose={() => setAction(null)} /> : …` pred skupnim obrazcem. **`PreviewFields.tsx`:** `case "task"` se odstrani.
6. **`KanbanBoard.tsx`:** tabla ima svojo kopijo `cards`, ki se po prvem izrisu ne osveži. Pomožna funkcija `withNewItems(current)` vrne `sourceItems`, če je `current` prazen, sicer `current` in na koncu še naloge iz `sourceItems`, ki jih v `current` ni (po `id`). Uporabi se za `boardCards` in kot `base` v `moveTask`. Obstoječi vrstni red in statusi kartic ostanejo, nova naloga se prikaže v stolpcu svojega stanja (Z5, SK1). Na `ProjectDetailsPage` so `items` filtrirani iz `data.tasks`, zato deluje tudi tam.
7. **`TaskDetails.tsx`:** vnaprej zapisani odstavek pod »Navodila za delo« se zamenja z `<p>{task.instructions}</p>` (Z7). Opis (`task.description`) se že prikazuje iz baze. Rok se izpiše kot `{task.deadline}` brez dodanega » 2026« (`deadline` iz backenda že vsebuje leto; odločitev 5).
8. **Dopolnitve za agenta (odločitev 6):**
   - `.claude/skills/add-api-endpoint/SKILL.md`: kratek razdelek »Create (POST)«: odgovor 201 z ustvarjenim elementom; v `DataProvider` brez optimistične posodobitve (ID dodeli strežnik), vrnjeni element se doda v `data` po uspehu, ob napaki brez `refresh()`, napaka gre v komponento; preverjanje, ki potrebuje naložen zapis (npr. član projekta), je 400 za 404/403.
   - `.claude/skills/write-tests/SKILL.md`: jsdom ne podpira `<dialog>.showModal()`, zato obrazce iz `PreviewProvider` testiraj kot samostojno komponento; za teste s pravim `DataProvider` naj `fetch` odgovarja glede na URL in metodo (kot v `KanbanBoard.test.tsx`).
   - `AGENTS.md`: v »Structure« vrstica, da so modalni obrazci v `components/common/PreviewProvider.tsx` in `PreviewFields.tsx` (odpre jih `usePreview().open({ kind })`, obrazec naloge v `components/tasks/TaskForm.tsx`) in da `KanbanBoard` hrani svojo kopijo nalog; v vrstici o seedu, da `luka.kovac` vodi vse štiri projekte in je njihov član, `neza.pirc` pa ne vodi nobenega.

## 5. Testi in preverjanje

Testi po skillu `write-tests`; imena `describe`/`it` v slovenščini; brez prave baze in omrežja.

### Backend – `backend/test/tasks.test.ts` (`describe("POST /api/tasks")`)

Mock Prisma razširjen: `task: { findFirst, update, create }`, `project: { findFirst }`. Žetoni: zaposleni (3), vodja projekta (7), vodja podjetja (1). Projekt 1: `managerId: 7`, `members` z `userId` 7, 2 in 3. Veljavno telo kot v §2.

| Test (`it`) | Pričakovano | SK |
|---|---|---|
| brez žetona vrne 401 | 401, `create` ni klican | SK6 |
| zavrne nalogo brez naslova, navodil, roka ali odgovorne osebe | za vsako manjkajoče ali prazno polje (`"   "`) 400; `project.findFirst` in `create` nista klicana | SK3 |
| zavrne neveljaven rok, prioriteto, stanje ali projekt | `deadline` `"2026-02-30"` in `"20. 12. 2026"`, `priority` `"Srednja"`, `status` `"ARHIVIRANO"`, `projectId` `"abc"` → 400; nič ni klicano | SK3 |
| projekt, ki ne obstaja ali ga uporabnik ne vidi, zavrne kot neobstoječ | 404; `project.findFirst` klican z `where: { id: 1, OR: [{ managerId: 7 }, { members: { some: { userId: 7 } } }] }`; `create` ni klican | SK5 |
| zavrne dodajanje v projekt, ki ga vodi drug vodja projekta | vodja projekta 7, `managerId: 8`, 7 je član → 403, `create` ni klican | SK2 |
| zaposlenemu, ki je član projekta, zavrne dodajanje | 403, `create` ni klican | SK2 |
| vodji podjetja, ki projekta ne vodi, zavrne dodajanje | 403; `findFirst` klican z `where: { id: 1 }` (vodja podjetja vidi vse) | SK2 |
| zavrne odgovorno osebo, ki ni član projekta | `assignedToId: 4` → 400, `create` ni klican | SK4 |
| vodja projekta ustvari nalogo v projektu, ki ga vodi | 201; `create` klican z `data` (`projectId: 1`, obrezan `title`, `description: null`, `instructions`, `deadline: new Date("2026-12-20T12:00:00Z")`, `priority: "HIGH"`, `status: "TODO"`, `assignedToId: 2`, `createdById: 7`); telo ima `status: "Za opraviti"`, `priority: "Visoka"`, `assigneeId: "2"`, `instructions` | SK1 |
| brez prioritete in stanja uporabi privzeti vrednosti | `create` z `priority: "MEDIUM"`, `status: "TODO"`; telo `priority: "Srednja"`, `status: "Za opraviti"` | SK1 (Z2) |

### Frontend – `frontend/test/TaskForm.test.tsx` (`describe("TaskForm")`)

Izris: `AuthContext.Provider` (prijavljen Luka, `id: "7"`, ali Ana, `id: "2"`), pravi `DataProvider`, `PreviewContext.Provider` (`open: vi.fn()`). Pomožna komponenta v testu izriše `TaskForm` (z `onClose = vi.fn()`) in `KanbanBoard` šele, ko so podatki naloženi, kot na pravi strani (tabla ima takrat že svojo kopijo kartic). `fetch` nadomeščen z `vi.stubGlobal`, odgovarja glede na URL: `/api/bootstrap` (projekta 1 »Prenova spletne strani« in 2 »Uvajanje zaposlenih« vodi 7, člani 7+2 oziroma 7+3; projekt 3 vodi 9, člana 7+4; osebe 2 Ana, 3 Maja, 4 Eva, 7 Luka; ena obstoječa naloga), `POST /api/tasks` uspeh (201, naloga v stanju »V teku«) ali napaka (400 s sporočilom). Polja se izpolnijo s `fireEvent.change` (iskanje po oznaki), oddaja s klikom na »Potrdi«.

| Test (`it`) | Pričakovano | SK |
|---|---|---|
| ponudi le projekte, ki jih uporabnik vodi | »Projekt« ima projekta 1 in 2, ne 3 | SK2 (vmesnik) |
| za izbrani projekt ponudi le njegove člane | »Dodeljeno« za projekt 1: Ana, Luka (ne Maja, Eva); po izbiri projekta 2: Luka, Maja | SK4 (vmesnik) |
| uporabniku, ki ne vodi nobenega projekta, namesto polj prikaže sporočilo | Ana: besedilo »Naloge dodaja vodja projekta.«, ni polja »Naslov naloge« | SK2 (vmesnik, Z4) |
| shrani nalogo, zapre obrazec in jo takoj prikaže na tabli | `fetch` klican z `"/api/tasks"`, `method: "POST"`, telo `{ projectId: 1, …, assignedToId: 2, priority: "HIGH", status: "IN_PROGRESS", deadline: "2026-12-20" }`; `onClose` klican; nova kartica v stolpcu »V teku« | SK1 |
| ob neuspešnem shranjevanju ostane odprt z vnesenimi podatki in prikaže napako | odgovor 400 s sporočilom → `role="alert"` s tem sporočilom, `onClose` ni klican, »Naslov naloge« ima še vneseno vrednost | SK8 |

### Frontend – `frontend/test/TaskDetails.test.tsx` (`describe("TaskDetails")`)

Izris z `DataContext.Provider` (vrednost s praznimi podatki in `vi.fn()` funkcijami), naloga podana kot `task`.

| Test (`it`) | Pričakovano | SK |
|---|---|---|
| prikaže opis in navodila za delo naloge | besedilo opisa in navodil naloge je prikazano, vnaprej zapisanega besedila (»Upoštevajte potrjena projektna izhodišča in skupna referenčna gradiva …«) ni | SK7 |
| rok prikaže brez podvojenega leta | prikazano »20. 12. 2026«, ne »20. 12. 2026 2026« | – (odločitev 5) |

### Ročno preverjanje (SK1–SK8 v brskalniku, povezava `PreviewProvider` → `TaskForm`)

Lokalna baza s seed podatki, oba dela zagnana. V seedu `luka.kovac` vodi vse štiri projekte in je njihov član; `ana.novak` je članica »Prenova spletne strani« in »Uvajanje zaposlenih«; `neza.pirc` (vodja podjetja) ne vodi nobenega projekta.
1. Prijava `luka.kovac@workit.si`, »Tabla Kanban« → »Dodaj nalogo«: »Projekt« ponudi štiri projekte; za »Prenova spletne strani« »Dodeljeno« ponudi le Ano Novak, Luko Kovača, Majo Sever in Marka Kosa; za »Uvajanje zaposlenih« le Ano, Evo Zupan, Luko in Tima Jereba (SK4).
2. »Potrdi« s praznim obrazcem → sporočilo o napaki, obrazec ostane odprt (SK3, SK8).
3. Naslov »Priprava kontrolnega seznama«, projekt »Prenova spletne strani«, Dodeljeno Ana Novak, rok, navodila »Preverite kontrast barv in velikost pisave.« → obrazec se zapre, kartica je takoj v »Za opraviti« (SK1); gumb »+« v stolpcu »V teku« odpre obrazec s stanjem »V teku«, nova naloga se pokaže v »V teku«; na strani projekta »Prenova spletne strani« je naloga na tabli.
4. Odjava, prijava `ana.novak@workit.si` → naloga je na tabli; klik na kartico → v podrobnostih sta njen opis in navodila »Preverite kontrast barv …« (SK7); »Dodaj nalogo« prikaže sporočilo namesto polj (Z4).
5. Prijava `neza.pirc@workit.si` → »Dodaj nalogo« prikaže sporočilo (SK2 v vmesniku).
6. Luka, ustavljen backend → »Potrdi« → obrazec ostane odprt z vnesenimi podatki in sporočilom (SK8).

SK2, SK5 in SK6 na ravni API-ja (obiti vmesnik) pokrijejo avtomatski testi.

### Zaključno (SK9)

V `backend` in `frontend`: `npm run lint -- --deny-warnings`, `npm run typecheck`, `npm test` – vse zeleno; obstoječi testi se ne spreminjajo. Nato PR v `MikiTsa/RIRS-Projekt` `main` prek GitHub MCP, cevovod (lint, build, test) zelen.

## 6. Tveganja

| Tveganje | Ukrep |
|---|---|
| `KanbanBoard` ima svojo kopijo nalog (`cards`); nova naloga se brez spremembe ne bi prikazala na že odprti tabli. | `withNewItems` doda nove naloge; test SK1 izriše tablo šele po nalaganju podatkov, zato brez popravka pade. |
| jsdom ne podpira `HTMLDialogElement.showModal()`, zato obrazca ni mogoče testirati skozi `PreviewProvider`. | `TaskForm` se testira kot samostojna komponenta; povezavo v `PreviewProvider` preveri ročni korak 3. |
| JavaScript neveljaven datum (`2026-02-30`) prevali v naslednji mesec. | `parseDeadline` primerja datum nazaj z vhodom; test SK3. |
| Časovni pas: datum ob polnoči UTC bi se lahko prikazal kot prejšnji dan. | Rok se shrani ob 12:00 UTC kot v `seed.ts`. |
| `project.findFirst` in `task.create` nista atomarna (članstvo bi se lahko vmes spremenilo). | Upravljanja članov v aplikaciji še ni (US-01); sprejemljivo. |
| Vodja projekta, ki ni član svojega projekta, sebi ne more dodeliti naloge. | Skladno z Z3 (le člani); v seedu je vodja član vseh projektov. |
| Števec nalog in napredek projekta (`project.tasks`, `progress`) na karticah projektov se do ponovnega nalaganja ne posodobita. | Spec omenja sezname nalog in Kanban; sprejemljivo (odločitev 4). |
| Dvojni klik na »Potrdi« lahko ustvari dve nalogi. | Sprejemljivo za MVP (ni v specifikaciji). |
| Polje `memberIds` v `/api/bootstrap` nima backend testa (kot `assigneeId` v 001). | Uporabljajo ga frontend testi in ročni korak 1. |
| Polje »Naloži priloge« ostane v obrazcu, a ničesar ne shrani. | Izven obsega po specifikaciji. |

## 7. Odprta vprašanja – odločitve

1. **Preverjanje obveznih polj na frontendu:** obrazec ne preverja sam (ostane `noValidate`); pošlje zahtevo in prikaže sporočilo backenda (400). »Dodeljeno« ima prazno prvo možnost, da mora vodja osebo izbrati sam. Odločeno: da.
2. **Oznaka polja:** ostane obstoječa oznaka »Dodeljeno« (ne »Odgovorna oseba«). Odločeno: da.
3. **Gumbi »Dodaj nalogo«** ostanejo vidni vsem vlogam; kdor ne vodi projekta, v obrazcu vidi sporočilo (Z4). Odločeno: da.
4. **Števec nalog in napredek projekta** se po dodajanju posodobita šele ob ponovnem nalaganju; `createTask` ne kliče `refresh()`. Odločeno: sprejemljivo.
5. **Podvojeno leto v podrobnostih naloge:** `TaskDetails` izpiše `{task.deadline} 2026`, `deadline` pa že vsebuje leto (»20. 12. 2026 2026«). Ni v specifikaciji. Odločeno: popravimo v skupini 5 (§4.7), s testom.
6. **Kaj je manjkalo v skillih in `AGENTS.md`:**
   - `add-api-endpoint` opisuje le spreminjanje (PATCH). Za ustvarjanje (POST) manjka: odgovor 201, brez optimistične posodobitve (ID dodeli strežnik), vrnjen element se doda v `data` po uspehu, brez `refresh()` ob napaki; in kam sodi preverjanje, ki potrebuje naložen zapis (član projekta → 400 po 403).
   - `write-tests`: manjka opomba, da jsdom ne podpira `<dialog>.showModal()` (obrazce iz `PreviewProvider` testiraj kot komponento), in da za teste s pravim `DataProvider` potrebuješ `fetch`, ki odgovarja glede na URL in metodo (kot v `KanbanBoard.test.tsx`), ne en sam odgovor iz predloge.
   - `AGENTS.md` (Structure) ne pove, da so vsi modalni obrazci v `components/common/PreviewProvider.tsx` in `PreviewFields.tsx` (odpre jih `usePreview().open({ kind })`) in da `KanbanBoard` hrani svojo kopijo nalog. Seed vrstica ne pove, kdo vodi katere projekte (potrebno za ročne preizkuse).

   Odločeno: dopolnitve iz §4.8 v skupini 6 (`tasks.md`), naštete v opisu PR.

## 8. Uporabljeni skilli

| Skill | Za kaj |
|---|---|
| `add-api-endpoint` | Pogodba (POST na `/api/tasks`, vhod z enumi in ID-ji, izhod v obliki iz `/api/bootstrap` prek obstoječe `taskItem`), vrstni red 401 → 400 → 404 → 403 → (400 član) → 201, vidnost v `where` (`projectScope`), umestitev točke pred upravljalcem napak, frontend povezava (`types/ui.ts` → `DataContext` → `DataProvider` → komponenta prikaže napako v slovenščini), zaključno preverjanje in kljukanje v `tasks.md`. Odstopanje: za ustvarjanje ni optimistične posodobitve in ne `refresh()` ob napaki (§4.3); skill se zato dopolni (odločitev 6). |
| `write-tests` | `backend/test/tasks.test.ts` (razširjen mock z `project.findFirst` in `task.create`, `vi.hoisted` + `vi.mock("../src/db.js")`, žetoni s `createToken`, preverjanje `where` in neklicanega `create` pri zavrnitvah), `frontend/test/TaskForm.test.tsx` in `frontend/test/TaskDetails.test.tsx` (Testing Library, `vi.stubGlobal("fetch")`, konteksti prek providerjev, `fireEvent`); vsak SK ima test, vsako pravilo uspeh in zavrnitev. |

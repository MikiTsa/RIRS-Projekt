# workIT MCP strežnik

Strežnik MCP (Model Context Protocol), prek katerega kodirni agent (npr. Claude Code) **uporablja aplikacijo workIT**: bere projekte in naloge ter spreminja status nalog. Strežnik nima svoje baze in ne obide pravil aplikacije: vsako orodje pokliče obstoječi REST API backenda kot ločen uporabniški račun za agenta, zato backend preveri vse pravice tako kot za človeka.

```text
Claude Code ──stdio (JSON-RPC)──> mcp-server ──HTTP + JWT──> backend /api ──> PostgreSQL
```

Narejen je z uradnim SDK [`@modelcontextprotocol/sdk`](https://github.com/modelcontextprotocol/typescript-sdk) (TypeScript), sheme argumentov so napisane z `zod`. Teče lokalno, agent ga zažene sam (transport stdio).

## Zagon

Predpogoji: Node.js 24 in lokalno zagnan backend (glej korenski `README.md`: baza v Dockerju, migracije, seed, `npm run dev` v `backend`).

1. **Račun za agenta.** V aplikaciji na strani za prijavo izberite »Ustvari račun« in ustvarite ločen račun z vlogo **Zaposleni** (npr. ime `Agent workIT`, e-naslov `agent@workit.si`, močno geslo). Agent ima tako najmanjše pravice: vidi le projekte, katerih član je, in spreminja status le nalogam, ki so mu dodeljene.
2. **Članstvo v projektu.** Aplikacija še nima upravljanja članov projekta (US-01), zato agenta v projekt doda skrbnik v lokalni bazi:
   ```text
   docker exec -it workit-db psql -U postgres -d workit
   insert into project_members ("userId", "projectId")
     select u.id, p.id from users u, projects p
     where u.email = 'agent@workit.si' and p.name = 'Prenova spletne strani';
   ```
   Naloge agentu dodeli vodja projekta v aplikaciji (»Dodaj nalogo«, odgovorna oseba »Agent workIT«).
3. **Poverilnice.** E-naslov in geslo agenta shranite kot **uporabniški okoljski spremenljivki** sistema Windows (Nastavitve sistema → Okoljske spremenljivke): `WORKIT_EMAIL`, `WORKIT_PASSWORD` in po želji `WORKIT_API_URL` (privzeto `http://localhost:3001`). Poverilnice nikoli niso v repozitoriju ali v `.mcp.json`; ta se nanje le sklicuje (`${WORKIT_EMAIL}`). Nato odprite nov terminal.
4. **Gradnja.** V mapi `mcp-server`: `npm ci` in `npm run build` (nastane `dist/index.js`).
5. **Agent.** V korenu repozitorija zaženite `claude`, odobrite strežnik `workit` iz `.mcp.json` in z `/mcp` preverite, da je povezan.

Ponovni `npm run db:seed` izbriše vse uporabnike, tudi agenta: korak 1 in 2 tedaj ponovite.

Preverjanje kode: `npm run lint -- --deny-warnings`, `npm run typecheck`, `npm run build`. Strežnik izpiše napako in se ustavi, če `WORKIT_EMAIL` ali `WORKIT_PASSWORD` manjka.

## Orodja

| Orodje | Vrsta | Argumenti | Klic API | Kaj vrne |
|---|---|---|---|---|
| `list_projects` | branje | – | `GET /api/bootstrap` | projekti, ki jih agent vidi: id, ime, status, napredek v %, vodja, datuma, število nalog |
| `list_tasks` | branje | `projectId` (celo število > 0, neobvezno), `status` (`TODO`, `IN_PROGRESS`, `DONE`, neobvezno), `onlyMine` (logična vrednost, privzeto `false`) | `GET /api/bootstrap` | naloge z `taskId`, oznako `WIT-…`, projektom, statusom, prioriteto, rokom, odgovorno osebo, opisom in navodili |
| `update_task_status` | pisanje | `taskId` (celo število > 0), `status` (`TODO`, `IN_PROGRESS`, `DONE`) | `PATCH /api/tasks/:id/status` | posodobljena naloga |

Vsako orodje ima naslov, opis za agenta (kaj naredi, kdaj ga uporabiti, pomen argumentov) in opombe (`readOnlyHint`, `idempotentHint`), ki odjemalcu povedo, ali orodje kaj spreminja.

**Validacija vhodnih podatkov** poteka na dveh ravneh:
- **Shema (zod):** SDK argumente preveri pred izvedbo orodja. Napačen tip ali vrednost se zavrne brez klica backenda, npr. `{"status": "FOO"}` → `Input validation error: Invalid option: expected one of "TODO"|"IN_PROGRESS"|"DONE" at status`.
- **Pravila aplikacije:** `list_tasks` zavrne projekt, ki ne obstaja ali agent ni njegov član; napake backenda (`403` naloga ni dodeljena agentu, `404` naloga ne obstaja, `401` prijava ni uspela) se agentu vrnejo kot napaka orodja (`isError`) s sporočilom backenda, npr. `Status lahko spremeni le oseba, ki ji je naloga dodeljena. (HTTP 403)`.

Prijava: strežnik se ob prvem klicu prijavi prek obstoječe `POST /api/auth/login`, hrani žeton JWT v pomnilniku in se ob odgovoru `401` prijavi znova.

## Viri

| URI | Vsebina |
|---|---|
| `workit://data-model` | [`data-model.md`](./data-model.md): entitete in povezave, vrednosti in slovenske oznake statusov, prioritet in vlog, pravila pravic, pomen stolpcev Kanbana. Agentu pove, kako razumeti podatke, ki jih vrnejo orodja. |

## Primer uporabe z agentom

Vodja projekta (`luka.kovac@workit.si`) v aplikaciji z gumbom »Dodaj nalogo« ustvari nalogo »Pregled besedil na začetni strani« v projektu »Prenova spletne strani«, odgovorna oseba »Agent workIT«, navodila »Preberite besedila na začetni strani, popravite tipkarske napake in nalogo premaknite v »V teku«, ko začnete.«. Nato v korenu repozitorija:

```text
claude -p "Prek strežnika MCP workit poišči naloge, ki so dodeljene tebi, in preberi njihova navodila. Nalogo »Pregled besedil na začetni strani« premakni v stanje V teku in na kratko povej, kaj moraš po navodilih narediti." --mcp-config .mcp.json --allowedTools "mcp__workit__list_projects,mcp__workit__list_tasks,mcp__workit__update_task_status"
```

Agent (Claude Code 2.1.337, model Claude Opus 5.5, 7. 12. 2026) je:

1. prebral vir `workit://data-model`;
2. poklical `list_tasks` z `{"onlyMine": true}` in dobil nalogo WIT-021 (`taskId` 21) z opisom in navodili;
3. poklical `update_task_status` z `{"taskId": 21, "status": "IN_PROGRESS"}`; backend je vrnil nalogo s statusom »V teku«;
4. odgovoril, da je naloga WIT-021 v »V teku«, in povzel navodila: pregledati besedila na začetni strani in popraviti tipkarske napake (tega ni naredil, ker naloga tega ni zahtevala).

V aplikaciji je kartica naloge po osvežitvi v stolpcu »V teku«, odgovorna oseba »Agent workIT«.

# workIT

[![CI/CD](https://github.com/MikiTsa/RIRS-Projekt/actions/workflows/ci-cd.yml/badge.svg?branch=main)](https://github.com/MikiTsa/RIRS-Projekt/actions/workflows/ci-cd.yml)

**workIT** je spletna aplikacija za organizacijo dela v manjših podjetjih in projektnih ekipah. Omogoča upravljanje projektov in nalog, dodeljevanje dela in navodil zaposlenim, spremljanje napredka na Kanban tabli, beleženje delovnega časa ter načrtovanje dnevnih obveznosti. Vodje lahko spremljajo napredek projektov in opravljene ure, vodja podjetja pa upravlja uporabnike.

## Uporabniške vloge

- **Zaposleni:** spremlja dodeljene naloge, beleži čas in ureja svoj dnevni načrt.
- **Vodja projekta:** ustvarja in dodeljuje projektne naloge, dodaja navodila ter spremlja napredek svojih projektov.
- **Vodja podjetja:** upravlja uporabnike in spremlja projekte ter evidence časa.

## Uporabljene tehnologije

- **Frontend:** React, TypeScript, Vite, CSS
- **Backend:** Node.js, Express, TypeScript
- **Podatkovna baza:** PostgreSQL
- **Dostop do baze:** node-postgres (`pg`), SQL
- **Avtentikacija:** JWT, bcrypt
- **Razvojna orodja:** Visual Studio Code, npm, Git, GitHub, Postman

## Zagon frontenda

Predpogoja: Node.js 24 LTS in npm.

```sh
npm install
npm run dev
```

Ukaze zaženite iz korenske mape projekta. Korenski `package.json` namesti
odvisnosti frontenda in razvojne ukaze posreduje v mapo `frontend/`.
Ukazi `npm run build`, `npm run lint` in `npm run typecheck` delujejo tudi iz korena.

Struktura projekta in razvojni ukazi so opisani v
[`frontend/README.md`](./frontend/README.md).

## CI/CD

Nameščena aplikacija: https://workit-mikitsa.netlify.app

Cevovod [`.github/workflows/ci-cd.yml`](./.github/workflows/ci-cd.yml) (GitHub Actions) se zažene ob vsakem pull requestu v `main` in ob vsakem pushu na `main`:

1. **lint** – oxlint preveri kodo frontenda in backenda; vsaka najdena napaka ali opozorilo ustavi cevovod.
2. **build** – zgradi frontend (`frontend/dist`) in backend (TypeScript v `backend/dist`) ter backend zapakira v Docker sliko. Odvisnosti npm so predpomnjene (`actions/setup-node`), rezultata se shranita kot artefakta `frontend-dist` in `backend-image`.
3. **test** – zažene teste frontenda in backenda (Vitest) in shrani poročilo o pokritosti kode kot artefakt `coverage-report`.
4. **deploy** – samo ob pushu na `main` in samo, če so lint, build in test uspešni (okolje `production`). Frontend iz artefakta namesti na Netlify, sliko backenda objavi v GitHub Container Registry in jo namesti na Render; podatkovna baza PostgreSQL teče na Neon.

Zaščita veje `main` zahteva pull request in uspešne preverbe lint, build in test.

## Agentno programiranje

Za agentno programiranje uporabljamo **Claude Code** z modelom **Claude Opus 5.5**. Navodila, orodja in omejitve agenta so shranjeni v repozitoriju, zato veljajo za vsakogar, ki agenta zažene v tem projektu.

Zagon na projektu:

1. Namestite Claude Code in se prijavite.
2. Na GitHubu ustvarite fine-grained token samo za ta repozitorij (dovoljenji Contents: read, Pull requests: read and write) in ga shranite v uporabniško okoljsko spremenljivko `GITHUB_PAT`. Tokena ne zapišite v nobeno datoteko. Nato odprite nov terminal.
3. V korenski mapi repozitorija zaženite `claude`.
4. Potrdite zaupanje mapi (šele nato veljajo nastavitve iz `.claude/settings.json`).
5. Odobrite strežnika MCP `github` in `workit` iz `.mcp.json` (za `workit` prej sledite [`mcp-server/README.md`](./mcp-server/README.md)).
6. Z ukazom `/mcp` preverite, da sta strežnika povezana.

| Datoteka | Namen |
|---|---|
| `AGENTS.md` | Navodila za agente: ukazi, struktura projekta, katero dokumentacijo prebrati pred delom, konvencije kode, testov in Gita, strežniki MCP in varnostne omejitve. |
| `CLAUDE.md` | Vstopna datoteka za Claude Code; z `@AGENTS.md` uvozi skupna navodila, da so zapisana le enkrat. |
| `.claude/settings.json` | Dovoljenja agenta: ukazi brez potrditve (lint, typecheck, testi, build), dejanja s potrditvijo (npr. `npm install`, `git push`, urejanje migracij in cevovoda), prepovedana dejanja (branje `.env`, `rm -rf`, `git push --force`, `git reset --hard`); registracija hooka. |
| `.claude/hooks/lint-changed.mjs` | Hook: po vsakem urejanju datoteke `.ts`, `.tsx` ali `.js` v `frontend/`, `backend/` ali `mcp-server/` zažene `oxlint --deny-warnings` in najdbe vrne agentu, ki jih mora odpraviti. |
| `.claude/skills/add-api-endpoint/` | Skill: postopek za novo REST končno točko v `backend/src/app.ts` in povezavo s frontendom (`apiRequest`, `DataProvider`). |
| `.claude/skills/write-tests/` | Skill: testi Vitest po konvencijah projekta (backend: supertest in nadomeščen Prisma; frontend: Testing Library in nadomeščen `fetch`). |
| `.mcp.json` | Strežnika MCP: `github` (oddaljeni GitHub MCP, orodji `repos` in `pull_requests`) za branje repozitorija in odpiranje pull requestov, token se prebere iz `GITHUB_PAT`; `workit` (naš strežnik iz `mcp-server/`) za delo z aplikacijo workIT prek računa za agenta. |
| `mcp-server/` | Lasten strežnik MCP za workIT: orodja `list_projects`, `list_tasks`, `update_task_status` in vir `workit://data-model`; kliče obstoječi API backenda. |
| `docs/specs/` | Razvoj na osnovi specifikacij: za vsako funkcionalnost `spec.md` (zahteve, sprejemni kriteriji) → `plan.md` (tehnični načrt) → `tasks.md` (naloge za agenta). |

## Dokumentacija

Projektna dokumentacija je v mapi [`docs/`](./docs/):

- [01 – Zasnova rešitve](./docs/01-zasnova-resitve.md)
- [02 – Funkcionalnosti in obseg](./docs/02-funkcionalnosti-in-obseg.md)
- [03 – Podatkovni model](./docs/03-podatkovni-model.md)
- [04 – Arhitektura in tehnološki sklad](./docs/04-arhitektura-in-tehnoloski-sklad.md)
- [05 – Uporabniške zgodbe](./docs/05-uporabniske-zgodbe.md)
- [06 – Wireframe-i](./docs/06-wireframe-i.md)

> Projekt je v fazi načrtovanja in razvoja.

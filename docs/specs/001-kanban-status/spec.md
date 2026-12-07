# 001 – Shranjevanje statusa nalog na Kanban tabli

- **Uporabniška zgodba:** US-03 – Kanban spremljanje statusa nalog (`docs/05-uporabniske-zgodbe.md`)
- **Funkcionalnost MVP:** 3 – Kanban spremljanje statusa nalog (`docs/02-funkcionalnosti-in-obseg.md`)
- **Stanje pred delom:** `docs/07-pregled-projekta.md`, US-03 – ocena »ne zadošča«

## Zgodba

Kot zaposleni želim spreminjati status svojih nalog na Kanban tabli, da lahko ekipi pokažem napredek dela.

## Trenutno stanje

- Naloge iz baze so prikazane v treh stolpcih (»Za opraviti«, »V teku«, »Opravljeno«).
- Premakniti je mogoče katerokoli kartico, ne glede na to, komu je naloga dodeljena.
- Premik se zgodi le v brskalniku in se ob osvežitvi strani izgubi; backend nima končne točke za spremembo statusa.

## Zahteve

1. Naloge so na Kanban tabli (stran »Tabla Kanban« in Kanban na strani projekta) prikazane v stolpcih po statusu. Ostanejo obstoječe oznake stolpcev »Za opraviti«, »V teku«, »Opravljeno«, ki ustrezajo stanjem »Za narediti«, »V izvajanju«, »Zaključeno« iz zgodbe.
2. Status naloge lahko spremeni samo uporabnik, ki mu je naloga dodeljena. Pravilo velja za vse vloge; nedodeljene naloge ne more premakniti nihče.
3. Sprememba statusa se shrani v bazo. Pravico preveri backend, ne le uporabniški vmesnik.
4. Po premiku se kartica takoj prikaže v novem stolpcu. Če shranjevanje ne uspe, se kartica vrne v prejšnji stolpec in uporabnik vidi sporočilo o napaki v slovenščini.
5. Kartice nalog, ki niso dodeljene prijavljenemu uporabniku, v vmesniku nimajo možnosti premika med stolpci.
6. Shranjeni status vidijo vsi, ki nalogo vidijo, ko naložijo ali osvežijo stran (tudi napredek projekta na nadzorni plošči se izračuna iz shranjenih statusov).

## Sprejemni kriteriji

| # | Kriterij | Pokriva AC iz US-03 |
|---|---|---|
| SK1 | Prijavljen uporabnik premakne kartico **svoje** naloge v drug stolpec: kartica se takoj prikaže v novem stolpcu in nov status je shranjen. | 3 |
| SK2 | Po osvežitvi strani je naloga iz SK1 še vedno v novem stolpcu. | 4 |
| SK3 | Drug član projekta po prijavi ali osvežitvi vidi nov status naloge. | 4 |
| SK4 | Zahteva za spremembo statusa naloge, ki je dodeljena drugemu uporabniku ali nikomur, je zavrnjena (ni pravice), status ostane nespremenjen. V vmesniku takšne kartice ni mogoče premakniti. | 2 |
| SK5 | Zahteva za nalogo, ki ne obstaja ali je uporabnik ne sme videti (ni član projekta), je zavrnjena kot »ne obstaja«, brez razkritja, da naloga obstaja. | 2 |
| SK6 | Zahteva z neveljavnim statusom (ni eden od treh) je zavrnjena kot neveljavna, status ostane nespremenjen. | 3 |
| SK7 | Zahteva brez prijave je zavrnjena. | 2 |
| SK8 | Če shranjevanje ne uspe, se kartica vrne v prejšnji stolpec in prikaže se sporočilo o napaki. | 3 |
| SK9 | Stolpci so »Za opraviti«, »V teku«, »Opravljeno«; vsaka naloga je v stolpcu svojega shranjenega statusa. | 1 |
| SK10 | Nova pravila imajo avtomatske teste (backend: SK1, SK4–SK7; frontend: SK1, SK8), obstoječi testi in cevovod ostanejo zeleni. | – |

## Izven obsega

- Sprotno osveževanje pri drugih uporabnikih brez ponovnega nalaganja (WebSocket, polling).
- Shranjevanje vrstnega reda kartic v stolpcu in vrstnega reda stolpcev (ostane le v brskalniku).
- Zgodovina sprememb statusa (US-13), spreminjanje izvajalca, ustvarjanje nalog (US-02).
- Preimenovanje oznak stolpcev.
- Spremembe podatkovnega modela: polje `Task.status` in stanja `TODO`, `IN_PROGRESS`, `DONE` že obstajajo.

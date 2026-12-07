# 002 – Dodeljevanje nalog in navodil

- **Uporabniška zgodba:** US-02 – Dodeljevanje nalog in navodil (`docs/05-uporabniske-zgodbe.md`)
- **Funkcionalnost MVP:** 2 – Dodeljevanje nalog z navodili, rokom in odgovorno osebo (`docs/02-funkcionalnosti-in-obseg.md`)
- **Stanje pred delom:** `docs/07-pregled-projekta.md`, US-02 – ocena »ne zadošča«

## Zgodba

Kot vodja projekta želim ustvariti nalogo z navodili, rokom in odgovorno osebo, da zaposleni vedo, kaj morajo narediti.

## Trenutno stanje

- Obrazec »Dodaj nalogo« obstaja (naslov, opis, projekt, dodeljeno, prioriteta, rok, stanje, navodila za delo, priloge), vendar se ob potrditvi zapre brez shranjevanja; backend nima končne točke za ustvarjanje naloge.
- Obrazec ponudi vse projekte, ki jih uporabnik vidi, in vse osebe, ne glede na izbrani projekt; obveznih podatkov ne preverja.
- Podrobnosti naloge pod »Navodila za delo« vedno prikažejo isto vnaprej zapisano besedilo namesto navodil naloge iz baze.

## Zahteve

1. Nalogo lahko doda le vodja projekta, in sicer samo v projekt, ki ga vodi (je njegov vodja). Pravilo velja za vse vloge in ga preveri backend, ne le uporabniški vmesnik.
2. Obvezni podatki so naslov, navodila za delo, rok in odgovorna oseba. Opis je neobvezen; prioriteta je privzeto »Srednja«, stanje privzeto »Za opraviti« (ali stolpec, iz katerega je bil obrazec odprt).
3. Odgovorna oseba je lahko le član izbranega projekta. Obrazec ponudi samo člane izbranega projekta, backend pravilo preveri.
4. Obrazec ponudi samo projekte, ki jih prijavljeni uporabnik vodi. Če uporabnik ne vodi nobenega projekta, obrazec namesto polj prikaže sporočilo, da naloge dodaja vodja projekta.
5. Ustvarjalec naloge je prijavljeni uporabnik. Po uspešnem shranjevanju se obrazec zapre in nova naloga je takoj (brez osvežitve strani) vidna na seznamih in na Kanban tabli v stolpcu svojega stanja.
6. Če shranjevanje ne uspe, obrazec ostane odprt z vnesenimi podatki in prikaže sporočilo o napaki v slovenščini.
7. Podrobnosti naloge prikažejo navodila za delo te naloge iz baze (in njen opis), ne vnaprej zapisanega besedila.

## Sprejemni kriteriji

| # | Kriterij | Pokriva AC iz US-02 |
|---|---|---|
| SK1 | Vodja projekta v projektu, ki ga vodi, ustvari nalogo z vsemi obveznimi podatki: naloga je shranjena (ustvarjalec je on), obrazec se zapre, naloga je takoj vidna v stolpcu svojega stanja. | 1, 2 |
| SK2 | Zahteva za dodajanje naloge v projekt, ki ga uporabnik ne vodi (tudi če je njegov član ali vodja podjetja), je zavrnjena (ni pravice); nič ni shranjeno. Obrazec takšnih projektov ne ponudi. | 1 |
| SK3 | Zahteva brez naslova, navodil, roka ali odgovorne osebe ali z neveljavnim rokom, prioriteto ali stanjem je zavrnjena kot neveljavna; nič ni shranjeno. | 2 |
| SK4 | Zahteva z odgovorno osebo, ki ni član izbranega projekta, je zavrnjena kot neveljavna; nič ni shranjeno. Obrazec za izbrani projekt ponudi le njegove člane. | 3 |
| SK5 | Zahteva za projekt, ki ne obstaja ali ga uporabnik ne vidi, je zavrnjena kot »ne obstaja«. | 1 |
| SK6 | Zahteva brez prijave je zavrnjena. | 1 |
| SK7 | Dodeljeni zaposleni po prijavi vidi novo nalogo in v njenih podrobnostih prebere njena navodila za delo. | 4 |
| SK8 | Če shranjevanje ne uspe, obrazec ostane odprt z vnesenimi podatki in prikaže sporočilo o napaki. | 2 |
| SK9 | Nova pravila imajo avtomatske teste (backend: SK1–SK6; frontend: SK1, SK4, SK7, SK8), obstoječi testi in cevovod ostanejo zeleni. | – |

## Izven obsega

- Urejanje in brisanje nalog, kasnejša menjava odgovorne osebe.
- Priloge (polje »Naloži priloge« ostane nespremenjeno), obvestila dodeljenim osebam.
- Upravljanje članov projekta (US-01) in dnevne obveznosti (obrazec »daily-task«, US-06).
- Preverjanje, da rok ni v preteklosti.
- Spremembe podatkovnega modela: `Task` že ima `instructions`, `deadline`, `assignedToId` in `createdById`.

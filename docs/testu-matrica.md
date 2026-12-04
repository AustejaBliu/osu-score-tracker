# Testų matrica

Testavimo data: 2026-12-04. Automatiniai testai paleidžiami komanda `npm test`.

## Suvestinė

| Testų grupė | Kiekis | Pavyko | Nepavyko |
|---|---|---|---|
| Vienetiniai testai (skaičiavimai, validacija, failų tikrinimas) | 32 | 32 | 0 |
| Integraciniai testai T01–T30 (`tests/integration.test.js`) | 30 | 30 | 0 |
| Naršyklės, prieinamumo ir validavimo patikros U01–U11 | 11 | 11 | 0 |
| Patikros skirtingose naršyklėse B01–B03 | 3 | – | – (laukia) |

Integraciniai testai paleidžia tikrą serverį su laikina duomenų baze (pradiniai duomenys iš `database/seed.js`), siunčia HTTP užklausas kaip naršyklė (slapukai, CSRF žetonas, failai) ir tikrina ir atsakymą, ir duomenų bazės būseną.

## Integraciniai testai

| ID | Tipas | Scenarijus | Įvestis | Laukiamas rezultatas | Faktinis rezultatas | Būsena |
|---|---|---|---|---|---|---|
| T01 | Teigiamas | Registracija su teisingais duomenimis | naujas_zaidejas, naujas@test.lt, slaptas123 ×2 | 302, rolė „player“, slaptažodis – bcrypt hash | 302 → /; rolė „player“; hash `$2b$12$…`; /profilis 200 | ✅ |
| T02 | Saugumas | XSS naudotojo varde | `<script>alert(1)</script>` | 422, reikšmė užkoduota | 422; HTML yra tik `&lt;script&gt;…` | ✅ |
| T03 | Saugumas | Prisijungus sukuriama nauja sesija | admin / Admin123! | 302, naujas sesijos ID (apsauga nuo session fixation) | 302; sesijos ID pasikeitė | ✅ |
| T04 | Netinkama įvestis | Neteisingas slaptažodis | admin / blogas | 401, bendras pranešimas | 401 „Neteisingas naudotojo vardas / el. paštas arba slaptažodis.“ | ✅ |
| T05 | Neleistina prieiga | Svetimo rezultato peržiūra | demo_player → GET /rezultatai/10 (aim_enjoyer); svečias → tas pats URL | 403; svečiui 302 → /prisijungti | 403; 302 → /prisijungti | ✅ |
| T06 | Teigiamas | Atsijungimas | POST /atsijungti | 302; /profilis → prisijungimas | 302 → /; /profilis → /prisijungti | ✅ |
| T07 | Saugumas | Forma be CSRF žetono | POST /profilis target_accuracy=55 be `_csrf` | 403, duomenys nepakeisti | 403; tikslas nepakito | ✅ |
| T08 | Saugumas | SQL injekcija paieškoje | `' OR 1=1 --` | 200, 0 rezultatų, be klaidos | 200; 0 dainų | ✅ |
| T09 | Saugumas | HTTP saugumo antraštės | GET / | CSP, nosniff, nėra X-Powered-By | Visos antraštės yra; X-Powered-By nėra | ✅ |
| T10 | Neleistina prieiga | Svečias atidaro apsaugotus URL | /mano-rezultatai, /rezultatai/naujas, /profilis, /admin | 302 → /prisijungti | Visi 4: 302 → /prisijungti | ✅ |
| T11 | Neleistina prieiga | Žaidėjas atidaro administravimą | demo_player: GET ir POST /admin/beatmaps | 403, daina nesukurta | 403, 403 | ✅ |
| T12 | Neleistina prieiga | Svetimo rezultato redagavimas | demo_player → rezultatas Nr. 10 (aim_enjoyer) | 403, duomenys nepakeisti | 403 (forma), 403 (POST); taškai nepakito | ✅ |
| T13 | Neleistina prieiga | Svetimo rezultato trynimas | demo_player POST /rezultatai/10/trinti | 403, įrašas lieka | 403; įrašas lieka DB | ✅ |
| T14 | Teigiamas | Sukurti rezultatą su ekrano nuotrauka | DISCO PRINCE [Normal]: 190/4/0/0, combo 314, PNG „../../evil.png“ | 302; 98.63 %, rangas S; failas atsitiktiniu vardu | 302 → /rezultatai/18; 98.63 %, S; `UUID.png` | ✅ |
| T15 | Teigiamas | Savininkas peržiūri rezultatą ir nuotrauką | demo_player: GET /rezultatai/18 ir /nuotrauka | 200, formulė; image/png | 200; „Kaip apskaičiuota“ rodoma; image/png, baitai identiški | ✅ |
| T16 | Teigiamas | Redaguoti rezultatą | 194/0/0/0 | Tikslumas ir rangas perskaičiuoti | 302; 100 %, SS | ✅ |
| T17 | Teigiamas | Ištrinti rezultatą su patvirtinimu | GET ir POST …/trinti | Patvirtinimas; įrašas ir failas ištrinti | Patvirtinimo puslapis; 302; įrašas 404; uploads/ tuščias | ✅ |
| T18 | Netinkama įvestis | Paspaudimų suma nesutampa | 100/4/0/0 (= 104, reikia 194) | 422 | 422 „…turi būti lygu 194 (dabar 104)“ | ✅ |
| T19 | Netinkama įvestis | Netinkama data | ateities data; 2026-02-30; 2005-01-01 | 422 visais atvejais | 422, 422, 422 | ✅ |
| T20 | Saugumas | Tekstinis failas su .png plėtiniu | fake.png = `<script>…` | 422, failas neišsaugotas | 422 „Leidžiami tik PNG ir JPG“; uploads/ tuščias | ✅ |
| T21 | Netinkama įvestis | Per didelis failas | 3 MB JPG | 422 | 422 „Failas per didelis – daugiausia 2 MB.“ | ✅ |
| T22 | Teigiamas | Beatmap'ų paieška pagal pavadinimą | q = zenith | 1 daina | 1 daina: Blue Zenith | ✅ |
| T23 | Teigiamas | Rezultatų paieška per 3 lenteles | daina „clover“ + min. tikslumas 95 % + min. 3★ | Rezultatų tiek, kiek rodo SQL patikra | 1 eilutė, sutampa su SQL | ✅ |
| T24 | Teigiamas | Asinchroninė paieška (JSON) | /api/beatmaps/search?q=freedom | JSON su 2 sudėtingumais | Another, FOUR DIMENSIONS | ✅ |
| T25 | Teigiamas | Vidutinis tikslumas | demo_player /mano-rezultatai | Sutampa su AVG iš DB | Rodoma 96.55 %, SQL AVG = 96.55 % | ✅ |
| T26 | Teigiamas | Progresas link tikslo | aim_enjoyer, tikslas 97.5 % | vidurkis ÷ tikslas × 100 | 99.6 % (97.08 ÷ 97.5) | ✅ |
| T27 | Teigiamas | Spausdinama ataskaita | GET /profilis/ataskaita | 200, visos skiltys | 200; Bendra statistika, Progresas, Geriausi rezultatai | ✅ |
| T28 | Teigiamas | Temos slapukas | POST /tema theme=dark | Slapukas 1 metams, tamsi tema | theme=dark (365 d.); `data-theme="dark"` | ✅ |
| T29 | Teigiamas | Administratorius prideda dainą ir sudėtingumą | osu ID 777777, trukmė 2:30; Insane 400 obj / 600 combo | 302, randama viešoje paieškoje | 302, 302; paieška randa 1 dainą | ✅ |
| T30 | Netinkama įvestis | Dainos su rezultatais trynimas | POST /admin/beatmaps/1/trinti | Atmesta, daina lieka | Atmesta su pranešimu; daina lieka | ✅ |

## Naršyklės, prieinamumo ir validavimo patikros

Patikrinta su Chromium 158 (Playwright), axe-core 4.14.1 ir W3C Nu HTML Checker 26.11.28.

| ID | Sritis | Scenarijus | Laukiamas rezultatas | Faktinis rezultatas | Būsena |
|---|---|---|---|---|---|
| U01 | Prisitaikantis dizainas | 375 px pločio ekranas | Nėra horizontalaus slinkimo | 19 puslapių: plotis 375 px | ✅ |
| U02 | Mastelis | 200 % (640 CSS px) | Turinys telpa | 19 puslapių: plotis ≤ 640 px | ✅ |
| U03 | Klaviatūra | Prisijungimas ir forma vien klaviatūra | Logiška Tab seka, Enter pateikia | Prisijungta vien klaviatūra; seka logiška | ✅ |
| U04 | Fokusas | Nuorodos, mygtukai, laukai | Matomas fokuso rėmelis | 3 px rėmelis visur | ✅ |
| U05 | Prieinamumas | axe-core WCAG 2.1 AA: kontrastas, žymos, alt | 0 pažeidimų | 0 pažeidimų, šviesi ir tamsi tema | ✅ |
| U06 | Konsolė | Naršyklės konsolė ir tinklo skydelis | Nėra netikėtų klaidų | Tik sąmoningas 404 puslapis | ✅ |
| U07 | HTML | W3C Nu HTML Checker, 19 puslapių | 0 klaidų | 0 klaidų | ✅ |
| U08 | CSS | style.css validavimas | 0 klaidų | 0 klaidų | ✅ |
| U09 | Spausdinimas | Ataskaita → PDF | Be navigacijos, šviesios spalvos | Navigacija ir mygtukai paslėpti | ✅ |
| U10 | Serverio žurnalas | Viso testavimo metu | Nėra netikėtų klaidų | Klaidų nėra | ✅ |
| U11 | Švarus diegimas | ZIP → naujas aplankas → README | Veikia su demo paskyra | Veikia (Node 22.23) | ✅ |
| B01 | Naršyklė 1 | Chrome: prisijungti → įrašyti → redaguoti → ištrinti → ataskaita | Viskas veikia | *Įrašyti versiją ir rezultatą* | ⏳ |
| B02 | Naršyklė 2 | Firefox arba Edge: tas pats scenarijus | Viskas veikia | *Įrašyti versiją ir rezultatą* | ⏳ |
| B03 | Telefonas | Tikras telefonas arba DevTools įrenginio režimas | Patogu naudotis | *Įrašyti* | ⏳ |

## Testavimo metu rasti ir ištaisyti trūkumai

| # | Trūkumas | Kaip rastas | Pataisymas |
|---|---|---|---|
| 1 | Neegzistuojanti data (2026-13-45) praeidavo DB patikrą | DB testas | `CHECK (played_at IS date(played_at))` |
| 2 | Švarus diegimas nepavyko dėl `better-sqlite3` kompiliavimo | Švaraus diegimo patikra | Pereita prie įtaisyto `node:sqlite` |
| 3 | Telefone sąrašas slinko horizontaliai (762 px) | Patikra 375 px ekrane | `.table-wrap { position: relative }` |
| 4 | Sudėtingumo pavadinimai „Insane“ ir „insane“ laikyti skirtingais | Integracinis testas | Palyginimas su `COLLATE NOCASE` |
| 5 | HTML klaida: `max` atributas tekstiniame lauke | W3C validatorius | Atributas pašalintas |
| 6 | HTML klaida: `required` sąraše be tuščios parinkties | W3C validatorius | `required` pašalintas |
| 7 | HTML įspėjimas: `<section>` be antraštės | W3C validatorius | Pakeista į `<div>` |
| 8 | Konsolėje 404 dėl `/favicon.ico` | Konsolės patikra | Pridėta `favicon.svg` |
| 9 | Progreso tekste rašyta „paskutinių 10“, nors rezultatų mažiau | Vizualinė patikra | Rodomas faktinis skaičius |
| 10 | Automatiniai testai įrašė duomenis į tikrą `database/app.sqlite`, kai `config.js` neturėjo laikinos DB nuostatos | Kataloge atsirado „Testinė daina“ | Keliai perkelti į `src/paths.js`; testai sustoja, jei DB nėra laikina |
| 11 | Windows sistemoje testai baigdavosi klaida EPERM (nepavyko ištrinti laikino aplanko) | `npm test` Windows kompiuteryje | Prieš trinant uždaroma DB, trynimas kartojamas |

## Žinomi apribojimai

- Sesijos saugomos serverio atmintyje: perkrovus serverį reikia prisijungti iš naujo.
- Palaikomas tik osu!standard režimas, rezultatai be modifikatorių; taškų skaičių įveda žaidėjas.
- Jei administratorius pakeičia sudėtingumo objektų skaičių, jau įrašyti rezultatai neperskaičiuojami.
- Tikslumas skaičiuojamas tik iš 300 / 100 / 50 / miss; osu!(lazer) dar įskaito slider galus, todėl jo rodomas tikslumas gali šiek tiek skirtis.
- SQLite neturi naudotojų paskyrų – DB prieiga ribojama failo teisėmis (failas ne `public/` aplanke).

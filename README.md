# osu! Score Tracker

osu! žaidėjų rezultatų, sudėtingumo lygių ir asmeninio progreso platforma.
Praktinis darbas II, „Informacijos pateikimo internete technologijos“, 2026 m.

**Autorė:** Austėja (darbas atliekamas individualiai dėl studentų skaičiaus pogrupyje).

## Technologijos

| Įrankis | Versija | Paskirtis |
|---|---|---|
| Node.js | ≥ 22.13 (tikrinta su 22.23) | serverio aplinka |
| Express | 5 | maršrutai, užklausų apdorojimas |
| EJS | 7 | serverio pusės šablonai |
| SQLite (įtaisytas `node:sqlite`) | – | reliacinė duomenų bazė (vienas failas) |
| bcryptjs | 3 | slaptažodžių maišymas |
| express-session | 1.19 | sesijos |
| helmet | 8 | HTTP saugumo antraštės |
| csrf-sync | 4 | CSRF apsauga (Synchronizer Token Pattern) |
| multer | 2 | ekrano nuotraukų įkėlimas |
| cookie-parser | 1.4 | temos slapuko skaitymas |

## Diegimas ir paleidimas

```bash
npm install          # įdiegia priklausomybes
npm run db:reset     # sukuria database/app.sqlite iš schema.sql ir įrašo pradinius duomenis
npm start            # http://localhost:3000
```

Nebūtina: nukopijuokite `.env.example` į `.env` ir nustatykite `SESSION_SECRET`.

Kūrimo metu patogu `npm run dev` (serveris persikrauna pakeitus failus).

## Testavimas

```bash
npm test   # 62 automatiniai testai: 32 vienetiniai + 30 integracinių (T01–T30)
```

Integraciniai testai (`tests/integration.test.js`) paleidžia tikrą serverį su **laikina** duomenų baze,
todėl `database/app.sqlite` ir `uploads/` nepaliečiami. Testų ID atitinka testų matricą `docs/testu-matrica.md`,
kurioje aprašytos ir naršyklės, prieinamumo bei validavimo patikros.

## Demonstracinės paskyros

| Naudotojas | Slaptažodis | Rolė |
|---|---|---|
| admin | Admin123! | administratorius |
| demo_player | Player123! | žaidėjas |
| aim_enjoyer | Player123! | žaidėjas |

## Projekto struktūra

```
src/
  app.js            Express konfigūracija, tarpinė PĮ, klaidų tvarkymas
  config.js         konfigūracija (.env)
  paths.js          DB ir įkėlimų vieta (testai naudoja laikiną DB)
  db.js             prisijungimas prie SQLite
  routes/           užklausų apdorojimas (maršrutai)
  models/           prieiga prie duomenų (SQL užklausos)
  services/         verslo logika (tikslumo ir rango skaičiavimas)
  middleware/       autentifikavimas, autorizavimas, CSRF
  views/            EJS šablonai (partials/ – bendri elementai)
public/             statiniai failai (CSS, JS)
database/           schema.sql, seed.js, reset.js
uploads/            įkeltos ekrano nuotraukos (nepasiekiamos tiesiogiai)
tests/              automatizuoti testai
docs/               ER diagrama, duomenų modelis, testų matrica
```

## Funkcijos

| Rolė | Galimybės |
|---|---|
| Svečias | beatmap'ų paieška (pavadinimas, ★ intervalas, statusas), dainos sudėtingumų peržiūra, tema |
| Žaidėjas | savo rezultatų CRUD su ekrano nuotrauka (svetimų rezultatų nemato), paieška (daina, rangas, min. tikslumas, min. ★), profilis su tikslumo tikslu ir progresu link jo, spausdinama suvestinė |
| Administratorius | dainų (beatmapset'ų) ir sudėtingumų CRUD |

Pagrindiniai adresai: `/beatmaps`, `/mano-rezultatai`, `/rezultatai/naujas`, `/profilis`, `/profilis/ataskaita`, `/admin/beatmaps`.

## Duomenų bazė

Lentelės: `users`, `beatmapsets`, `beatmaps`, `scores`.
Ryšiai „vienas su daugeliu“: beatmapset → beatmaps, beatmap → scores, user → scores.

Vientisumo taisyklės:
- ištrynus naudotoją, jo rezultatai ištrinami (`ON DELETE CASCADE`);
- beatmap'o, turinčio rezultatų, ištrinti negalima (`ON DELETE RESTRICT`);
- trigeriai tikrina, kad 300+100+50+miss = beatmap'o objektų skaičius ir combo ≤ max combo;

## Žinomi apribojimai

- Palaikomas tik osu!standard režimas, rezultatai be modifikatorių.
- Jei administratorius pakeičia sudėtingumo objektų skaičių, jau įrašyti rezultatai neperskaičiuojami.
- Demonstraciniai taškų skaičiai sugeneruoti, o beatmap'ų duomenys tikri.

## Trečiųjų šalių ištekliai

- Beatmap'ų metaduomenys: osu! (ppy Pty Ltd), gauti per osu.direct API veidrodį. osu! logotipas ir paveikslėliai nenaudojami.
- Tikslumo ir rangų formulės: [osu! wiki – Accuracy](https://osu.ppy.sh/wiki/en/Gameplay/Accuracy), rangai pagal osu!(lazer): [Feature comparison](https://osu.ppy.sh/wiki/en/Client/Release_stream/Lazer/Feature_comparison).
- DI pagalba: Claude (Anthropic) naudotas planuojant ir rašant kodą. Visas kodas peržiūrėtas ir suprastas.

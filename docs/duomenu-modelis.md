# Duomenų modelis

Diagrama: [`er-diagrama.svg`](er-diagrama.svg) (PNG ataskaitai: `er-diagrama.png`).
Schema: [`database/schema.sql`](../database/schema.sql).

## Duomenų žodynas

| Lentelė | Paskirtis | Pirminis raktas | Išoriniai raktai | Unikalumas |
|---|---|---|---|---|
| `users` | Naudotojų paskyros ir rolės (žaidėjas, administratorius), asmeninis tikslumo tikslas | `id` | – | `username`, `email` (be didžiųjų / mažųjų raidžių skirtumo) |
| `beatmapsets` | Daina: tikras osu! beatmap'ų rinkinys (pavadinimas, atlikėjas, maperis, BPM, trukmė, statusas) | `id` | `created_by` → `users.id` (gali būti NULL) | `osu_set_id` |
| `beatmaps` | Konkretus dainos sudėtingumas: žvaigždės, max combo, objektų skaičius | `id` | `set_id` → `beatmapsets.id` | `osu_beatmap_id`; (`set_id`, `difficulty_name`) |
| `scores` | Žaidėjo įrašytas bandymas: taškai, paspaudimai, combo, data, ekrano nuotrauka | `id` | `user_id` → `users.id`; `beatmap_id` → `beatmaps.id` | – |

### Svarbiausi atributai

| Atributas | Tipas | Reikšmė |
|---|---|---|
| `users.role` | TEXT | `player` arba `admin`. Registruojantis visada `player`; administratorius kuriamas tik `seed` skriptu |
| `users.target_accuracy` | REAL NULL | Tikslumo tikslas (%). Iš jo skaičiuojamas progresas profilyje |
| `beatmapsets.status` | TEXT | `ranked`, `approved` arba `loved`, nes kataloge laikomi tik osu! patvirtinti beatmap'ai |
| `beatmaps.object_count` | INTEGER | circles + sliders + spinners. Su juo tikrinama rezultato paspaudimų suma |
| `beatmaps.max_combo` | INTEGER | Didžiausias įmanomas combo. Rezultato `combo` jo viršyti negali |
| `scores.n300 … nmiss` | INTEGER | Paspaudimų skaičiai iš osu! rezultatų ekrano |
| `scores.accuracy`, `scores.grade` | REAL, TEXT | Apskaičiuojami serveryje (`src/services/scoring.js`) |
| `scores.screenshot_path` | TEXT NULL | Serverio sugeneruotas failo vardas `UUID.png` / `UUID.jpg` aplanke `uploads/` |

## Ryšiai („vienas su daugeliu“)

| Ryšys | Kardinalumas | Šalinant „vienas“ pusę | Kodėl taip |
|---|---|---|---|
| `users` → `scores` | 1 : 0..* | `CASCADE` – ištrinami žaidėjo rezultatai | Rezultatas be žaidėjo neturi prasmės |
| `beatmaps` → `scores` | 1 : 0..* | `RESTRICT` – neleidžiama | Negalima prarasti žaidėjų rezultatų; programa rodo pranešimą |
| `beatmapsets` → `beatmaps` | 1 : 0..* | `CASCADE`, bet jei bent vienas sudėtingumas turi rezultatų, suveikia `RESTRICT` | Sudėtingumas be dainos neegzistuoja |
| `users` → `beatmapsets` | 0..1 : 0..* | `SET NULL` | Daina kataloge lieka, nors ją pridėjęs administratorius ištrintas |

## Apribojimai duomenų bazėje

- **CHECK:** vardo ilgis 3–20; el. pašto formatas; `role`, `status` ir `grade` iš leistinų reikšmių sąrašo; skaičiai ≥ 0; tikslumas 0–100; žvaigždės 0–20; `object_count ≤ max_combo`; `played_at IS date(played_at)` (neegzistuojančios datos, pvz. 2026-02-30, atmetamos).
- **Trigeriai** `scores_check_insert` / `scores_check_update`: `n300 + n100 + n50 + nmiss = beatmaps.object_count` ir `combo ≤ beatmaps.max_combo`.
- **Išoriniai raktai** įjungiami kiekvienam prisijungimui (`PRAGMA foreign_keys = ON`, `src/db.js`).
- **Indeksai:** `beatmaps(set_id)`, `scores(user_id)`, `scores(beatmap_id)` greitesnėms paieškoms ir JOIN užklausoms.

Tie patys apribojimai tikrinami ir programoje (`src/services/*Validation.js`), kad naudotojas matytų aiškų pranešimą prie lauko. Duomenų bazės apribojimai yra paskutinė apsauga, jei kas nors apeitų formą.

## Sąmoninga denormalizacija

`scores.accuracy` ir `scores.grade` vienareikšmiškai išplaukia iš `n300 / n100 / n50 / nmiss`, todėl griežtai normalizuotoje schemoje jų nereikėtų. Jie saugomi, nes:

1. pagal juos filtruojama ir rūšiuojama (rangas, min. tikslumas, vidurkiai); skaičiuojant kiekvienoje užklausoje SQL taptų sudėtingas;
2. jų nekeičia naudotojas: abu laukus apskaičiuoja tik serveris tame pačiame įrašymo veiksme, todėl nesuderintų reikšmių atsirasti negali.

## CRUD aprėptis

| Esybė | Create | Read | Update | Delete | Kas gali |
|---|---|---|---|---|---|
| `scores` | ✔ | ✔ | ✔ | ✔ (su patvirtinimu) | Tik savininkas (mato ir keičia tik savo rezultatus) |
| `beatmapsets` | ✔ | ✔ | ✔ | ✔ (tik be rezultatų) | Administratorius; skaityti gali visi |
| `beatmaps` | ✔ | ✔ | ✔ | ✔ (tik be rezultatų) | Administratorius; skaityti gali visi |
| `users` | ✔ (registracija) | ✔ (profilis) | ✔ (tikslumo tikslas) | – | Pats naudotojas |

**Pagrįsti apribojimai:** naudotojo vardas ir el. paštas po registracijos nekeičiami – jais prisijungiama, o profilyje keičiamas tik tikslumo tikslas. Rolės keitimo sąsajos nėra (saugumo sprendimas). Paskyrų šalinimas sąmoningai neįgyvendintas: tai nėra pagrindinis darbo scenarijus, o duomenų bazėje `ON DELETE CASCADE` užtikrina, kad ištrynus naudotoją neliktų jo rezultatų.

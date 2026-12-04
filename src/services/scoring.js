// osu!standard tikslumo ir rango skaičiavimas iš paspaudimų skaičių.
// Šaltiniai: https://osu.ppy.sh/wiki/en/Gameplay/Accuracy ir osu!(lazer) rangų ribos
// https://osu.ppy.sh/wiki/en/Client/Release_stream/Lazer/Feature_comparison

function totalHits({ n300, n100, n50, nmiss }) {
  return n300 + n100 + n50 + nmiss;
}

// Tikslumas (%) = (300·n300 + 100·n100 + 50·n50) / (300 · visi objektai) · 100
function calculateAccuracy(hits) {
  const total = totalHits(hits);
  if (total === 0) return 0;
  const points = 300 * hits.n300 + 100 * hits.n100 + 50 * hits.n50;
  return Math.round((points / (300 * total)) * 100 * 100) / 100; // 2 skaičiai po kablelio
}

// Rangas pagal osu!(lazer) taisykles – priklauso tik nuo tikslumo (ir S – nuo miss'ų).
// Naudojamas neapvalintas tikslumas, kad pvz. 94.996 % nebūtų laikoma 95 %.
function calculateGrade(hits) {
  const total = totalHits(hits);
  if (total === 0) return 'D';
  const acc = (300 * hits.n300 + 100 * hits.n100 + 50 * hits.n50) / (300 * total);

  if (hits.n300 === total) return 'SS';              // 100 %
  if (acc >= 0.95 && hits.nmiss === 0) return 'S';  // ≥ 95 % ir nė vieno miss
  if (acc >= 0.9) return 'A';                        // ≥ 90 % (arba ≥ 95 % su miss'ais)
  if (acc >= 0.8) return 'B';
  if (acc >= 0.7) return 'C';
  return 'D';
}

module.exports = { totalHits, calculateAccuracy, calculateGrade };

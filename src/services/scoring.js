// osu!standard tikslumo ir rango skaičiavimas iš paspaudimų skaičių.
// Šaltinis: https://osu.ppy.sh/wiki/en/Gameplay/Accuracy ir https://osu.ppy.sh/wiki/en/Gameplay/Grade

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

// Rangas priklauso nuo 300-ų dalies, 50-ų dalies ir miss skaičiaus (ne tiesiogiai nuo tikslumo).
function calculateGrade(hits) {
  const total = totalHits(hits);
  if (total === 0) return 'D';
  const ratio300 = hits.n300 / total;
  const ratio50 = hits.n50 / total;
  const noMiss = hits.nmiss === 0;

  if (hits.n300 === total) return 'SS';
  if (ratio300 > 0.9 && ratio50 <= 0.01 && noMiss) return 'S';
  if ((ratio300 > 0.8 && noMiss) || ratio300 > 0.9) return 'A';
  if ((ratio300 > 0.7 && noMiss) || ratio300 > 0.8) return 'B';
  if (ratio300 > 0.6) return 'C';
  return 'D';
}

module.exports = { totalHits, calculateAccuracy, calculateGrade };

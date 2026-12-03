// Rezultato formos tikrinimas serveryje ir tikslumo/rango apskaičiavimas.
const { calculateAccuracy, calculateGrade } = require('./scoring');

const OSU_RELEASE = '2007-09-16'; // anksčiau osu! rezultatų būti negalėjo
const MAX_SCORE = 10_000_000_000;

const str = (v) => (typeof v === 'string' ? v.trim() : '');

// Šiandienos data vietos laiku formatu YYYY-MM-DD
const today = () => new Date().toLocaleDateString('sv-SE');

// Sveikasis neneigiamas skaičius; tarpai tarp skaitmenų leidžiami (1 234 567)
function parseCount(raw, label, errors, key, max = MAX_SCORE) {
  const text = str(raw).replace(/[\s ]/g, '');
  if (text === '') { errors[key] = `Įveskite: ${label.toLowerCase()}.`; return null; }
  if (!/^\d+$/.test(text)) { errors[key] = `${label}: tik sveikasis skaičius ≥ 0.`; return null; }
  const n = Number(text);
  if (n > max) { errors[key] = `${label}: per didelė reikšmė (daugiausia ${max}).`; return null; }
  return n;
}

/**
 * @param body        req.body
 * @param findBeatmap funkcija (id) → beatmap'as arba undefined
 * @returns {{ values, errors, data, beatmap }}  data – paruošta įrašyti į DB (jei errors tuščias)
 */
function validateScore(body, findBeatmap, now = today()) {
  const values = {
    beatmap_id: str(body.beatmap_id),
    score: str(body.score),
    n300: str(body.n300), n100: str(body.n100), n50: str(body.n50), nmiss: str(body.nmiss),
    combo: str(body.combo),
    played_at: str(body.played_at),
  };
  const errors = {};

  let beatmap = null;
  if (!/^\d{1,9}$/.test(values.beatmap_id)) {
    errors.beatmap_id = 'Pasirinkite beatmap\'ą iš sąrašo.';
  } else {
    beatmap = findBeatmap(Number(values.beatmap_id)) ?? null;
    if (!beatmap) errors.beatmap_id = 'Toks beatmap\'as nerastas. Pasirinkite iš sąrašo.';
  }

  const score = parseCount(values.score, 'Taškai', errors, 'score');
  const n300 = parseCount(values.n300, '300', errors, 'n300', 100_000);
  const n100 = parseCount(values.n100, '100', errors, 'n100', 100_000);
  const n50 = parseCount(values.n50, '50', errors, 'n50', 100_000);
  const nmiss = parseCount(values.nmiss, 'Miss', errors, 'nmiss', 100_000);
  const combo = parseCount(values.combo, 'Combo', errors, 'combo', 100_000);

  // Paspaudimų suma turi sutapti su beatmap'o objektų skaičiumi
  const countsOk = [n300, n100, n50, nmiss].every((n) => n != null);
  if (beatmap && countsOk) {
    const total = n300 + n100 + n50 + nmiss;
    if (total !== beatmap.object_count) {
      errors.n300 = `300 + 100 + 50 + miss turi būti lygu ${beatmap.object_count} (dabar ${total}).`;
    }
  }
  if (beatmap && combo != null && combo > beatmap.max_combo) {
    errors.combo = `Combo negali viršyti šio beatmap'o maksimumo (${beatmap.max_combo}x).`;
  }
  if (beatmap && combo != null && countsOk && nmiss === 0 && combo === 0) {
    errors.combo = 'Be miss\'ų combo negali būti 0.';
  }

  // Data: tikra kalendorinė data, ne ateityje, ne anksčiau nei išleistas osu!
  const d = values.played_at;
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d))
    && new Date(d).toISOString().slice(0, 10) === d;
  if (!d) errors.played_at = 'Įveskite žaidimo datą.';
  else if (!validDate) errors.played_at = 'Neteisinga data.';
  else if (d > now) errors.played_at = 'Data negali būti ateityje.';
  else if (d < OSU_RELEASE) errors.played_at = 'Data negali būti ankstesnė nei osu! išleidimas (2007-09-16).';

  if (Object.keys(errors).length > 0) return { values, errors, data: null, beatmap };

  const hits = { n300, n100, n50, nmiss };
  return {
    values,
    errors,
    beatmap,
    data: {
      beatmap_id: beatmap.id, score, n300, n100, n50, nmiss, combo,
      accuracy: calculateAccuracy(hits),
      grade: calculateGrade(hits),
      played_at: d,
    },
  };
}

// DB trigerių klaidas (jei kas nors apeitų formą) paverčiame suprantamais pranešimais
function dbErrorToFieldError(err) {
  const msg = String(err?.message ?? '');
  if (msg.includes('hit_count_mismatch')) return { n300: 'Paspaudimų suma nesutampa su objektų skaičiumi.' };
  if (msg.includes('combo_too_high')) return { combo: 'Combo viršija beatmap\'o maksimumą.' };
  return null;
}

module.exports = { validateScore, dbErrorToFieldError, today, OSU_RELEASE };

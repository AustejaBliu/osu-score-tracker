// Administratoriaus formų (beatmapset'as ir sudėtingumas) tikrinimas serveryje.
const { STATUSES } = require('./filters');

const str = (v) => (typeof v === 'string' ? v.trim() : '');

function requiredText(value, label, max, errors, key) {
  if (!value) errors[key] = `Įveskite: ${label.toLowerCase()}.`;
  else if (value.length > max) errors[key] = `${label}: daugiausia ${max} simbolių.`;
}

function positiveInt(raw, label, max, errors, key) {
  if (raw === '') { errors[key] = `Įveskite: ${label.toLowerCase()}.`; return null; }
  if (!/^\d+$/.test(raw) || Number(raw) < 1 || Number(raw) > max) {
    errors[key] = `${label}: sveikasis skaičius nuo 1 iki ${max}.`;
    return null;
  }
  return Number(raw);
}

function decimal(raw, label, min, max, errors, key) {
  const text = raw.replace(',', '.');
  if (text === '') { errors[key] = `Įveskite: ${label.toLowerCase()}.`; return null; }
  const n = Number(text);
  if (!/^\d+(\.\d{1,2})?$/.test(text) || n < min || n > max) {
    errors[key] = `${label}: skaičius nuo ${min} iki ${max} (iki 2 skaičių po kablelio).`;
    return null;
  }
  return n;
}

// Trukmė: „4:09“ arba sekundės „249“
function parseLength(raw, errors) {
  if (raw === '') { errors.length = 'Įveskite trukmę.'; return null; }
  let sec = null;
  const m = /^(\d{1,2}):([0-5]\d)$/.exec(raw);
  if (m) sec = Number(m[1]) * 60 + Number(m[2]);
  else if (/^\d{1,4}$/.test(raw)) sec = Number(raw);
  if (!sec || sec > 3600) {
    errors.length = 'Trukmė: formatu m:ss (pvz., 4:09) arba sekundėmis, iki 60 min.';
    return null;
  }
  return sec;
}

function validateBeatmapset(body) {
  const values = {
    osu_set_id: str(body.osu_set_id), title: str(body.title), artist: str(body.artist),
    mapper: str(body.mapper), bpm: str(body.bpm), length: str(body.length), status: str(body.status),
  };
  const errors = {};
  const osuSetId = positiveInt(values.osu_set_id, 'osu! beatmapset ID', 99_999_999, errors, 'osu_set_id');
  requiredText(values.title, 'Pavadinimas', 200, errors, 'title');
  requiredText(values.artist, 'Atlikėjas', 200, errors, 'artist');
  requiredText(values.mapper, 'Maperis', 50, errors, 'mapper');
  const bpm = decimal(values.bpm, 'BPM', 1, 1000, errors, 'bpm');
  const lengthSec = parseLength(values.length, errors);
  if (!STATUSES.includes(values.status)) errors.status = 'Pasirinkite statusą.';

  return {
    values, errors,
    data: {
      osu_set_id: osuSetId, title: values.title, artist: values.artist, mapper: values.mapper,
      bpm, length_sec: lengthSec, status: values.status,
    },
  };
}

function validateBeatmap(body) {
  const values = {
    osu_beatmap_id: str(body.osu_beatmap_id), difficulty_name: str(body.difficulty_name),
    star_rating: str(body.star_rating), max_combo: str(body.max_combo), object_count: str(body.object_count),
  };
  const errors = {};
  const osuId = positiveInt(values.osu_beatmap_id, 'osu! beatmap ID', 99_999_999, errors, 'osu_beatmap_id');
  requiredText(values.difficulty_name, 'Sudėtingumo pavadinimas', 80, errors, 'difficulty_name');
  const stars = decimal(values.star_rating, 'Žvaigždės', 0, 20, errors, 'star_rating');
  const maxCombo = positiveInt(values.max_combo, 'Max combo', 100_000, errors, 'max_combo');
  const objects = positiveInt(values.object_count, 'Objektų skaičius', 100_000, errors, 'object_count');
  if (maxCombo != null && objects != null && objects > maxCombo) {
    errors.object_count = 'Objektų negali būti daugiau nei max combo.';
  }
  return {
    values, errors,
    data: {
      osu_beatmap_id: osuId, difficulty_name: values.difficulty_name, star_rating: stars,
      max_combo: maxCombo, object_count: objects,
    },
  };
}

// 249 → "4:09" (formos laukui)
const formatLength = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

module.exports = { validateBeatmapset, validateBeatmap, formatLength };

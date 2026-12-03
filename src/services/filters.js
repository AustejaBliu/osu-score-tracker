// Paieškos formų (GET parametrų) apdorojimas.
// values – grąžinama į formą (kad naudotojas matytų, ką įvedė),
// filters – švarios reikšmės SQL užklausai, errors – netinkamų laukų pranešimai.

const GRADES = ['SS', 'S', 'A', 'B', 'C', 'D'];
const STATUSES = ['ranked', 'approved', 'loved'];

const str = (v) => (typeof v === 'string' ? v.trim() : '');

// Tuščia reikšmė → null (filtras nenaudojamas); netinkama → klaida.
function parseNumber(raw, { min, max, label }, errors, key) {
  const text = str(raw).replace(',', '.');
  if (text === '') return null;
  const n = Number(text);
  if (!Number.isFinite(n) || n < min || n > max) {
    errors[key] = `${label}: įveskite skaičių nuo ${min} iki ${max}.`;
    return null;
  }
  return n;
}

function parseBeatmapFilters(query) {
  const values = {
    q: str(query.q).slice(0, 100),
    min_stars: str(query.min_stars),
    max_stars: str(query.max_stars),
    status: str(query.status),
  };
  const errors = {};
  const filters = {
    q: values.q || null,
    minStars: parseNumber(values.min_stars, { min: 0, max: 20, label: 'Min. žvaigždės' }, errors, 'min_stars'),
    maxStars: parseNumber(values.max_stars, { min: 0, max: 20, label: 'Maks. žvaigždės' }, errors, 'max_stars'),
    status: STATUSES.includes(values.status) ? values.status : null,
  };
  if (filters.minStars != null && filters.maxStars != null && filters.minStars > filters.maxStars) {
    errors.max_stars = 'Maks. žvaigždės negali būti mažiau už min.';
    filters.maxStars = null;
  }
  return { values, filters, errors };
}

function parseScoreFilters(query) {
  const values = {
    q: str(query.q).slice(0, 100),
    grade: str(query.grade),
    min_accuracy: str(query.min_accuracy),
    min_stars: str(query.min_stars),
  };
  const errors = {};
  const filters = {
    q: values.q || null,
    grade: GRADES.includes(values.grade) ? values.grade : null,
    minAccuracy: parseNumber(values.min_accuracy, { min: 0, max: 100, label: 'Min. tikslumas' }, errors, 'min_accuracy'),
    minStars: parseNumber(values.min_stars, { min: 0, max: 20, label: 'Min. žvaigždės' }, errors, 'min_stars'),
  };
  return { values, filters, errors };
}

const hasActiveFilters = (filters) => Object.values(filters).some((v) => v != null);

module.exports = { parseBeatmapFilters, parseScoreFilters, hasActiveFilters, GRADES, STATUSES };

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateScore } = require('../src/services/scoreValidation');
const { parseBeatmapFilters, parseScoreFilters } = require('../src/services/filters');

// Netikras beatmap'as: 100 objektų, max combo 150
const BM = { id: 7, object_count: 100, max_combo: 150 };
const find = (id) => (id === 7 ? BM : undefined);
const TODAY = '2026-12-03';

const valid = {
  beatmap_id: '7', score: '1 234 567', n300: '95', n100: '5', n50: '0', nmiss: '0', combo: '150', played_at: '2026-11-30',
};

test('teisingas rezultatas: apskaičiuojamas tikslumas ir rangas, tarpai skaičiuose leidžiami', () => {
  const { errors, data } = validateScore(valid, find, TODAY);
  assert.deepEqual(errors, {});
  assert.equal(data.score, 1234567);
  assert.equal(data.accuracy, 96.67);
  assert.equal(data.grade, 'S');
});

test('paspaudimų suma turi sutapti su objektų skaičiumi', () => {
  const { errors } = validateScore({ ...valid, n300: '90' }, find, TODAY);
  assert.match(errors.n300, /100/);
});

test('combo negali viršyti max combo', () => {
  assert.ok(validateScore({ ...valid, combo: '151' }, find, TODAY).errors.combo);
});

test('neegzistuojantis arba netinkamas beatmap_id', () => {
  assert.ok(validateScore({ ...valid, beatmap_id: '999' }, find, TODAY).errors.beatmap_id);
  assert.ok(validateScore({ ...valid, beatmap_id: '7 OR 1=1' }, find, TODAY).errors.beatmap_id);
});

test('neigiami, trupmeniniai ir tekstiniai skaičiai atmetami', () => {
  const { errors } = validateScore({ ...valid, n100: '-1', n50: '2.5', score: 'abc' }, find, TODAY);
  assert.ok(errors.n100 && errors.n50 && errors.score);
});

test('data: ateitis, neegzistuojanti diena ir prieš osu! atmetamos', () => {
  assert.ok(validateScore({ ...valid, played_at: '2026-12-04' }, find, TODAY).errors.played_at);
  assert.ok(validateScore({ ...valid, played_at: '2026-02-30' }, find, TODAY).errors.played_at);
  assert.ok(validateScore({ ...valid, played_at: '2005-01-01' }, find, TODAY).errors.played_at);
  assert.deepEqual(validateScore({ ...valid, played_at: TODAY }, find, TODAY).errors, {});
});

test('tušti privalomi laukai', () => {
  const { errors } = validateScore({}, find, TODAY);
  for (const k of ['beatmap_id', 'score', 'n300', 'n100', 'n50', 'nmiss', 'combo', 'played_at']) {
    assert.ok(errors[k], `trūksta klaidos laukui ${k}`);
  }
});

test('filtrai: netinkami skaičiai ir nežinomas rangas ignoruojami', () => {
  const r = parseScoreFilters({ grade: 'X', min_accuracy: '150', min_stars: '4,5' });
  assert.equal(r.filters.grade, null);
  assert.equal(r.filters.minAccuracy, null);
  assert.ok(r.errors.min_accuracy);
  assert.equal(r.filters.minStars, 4.5); // kablelis priimamas
  const b = parseBeatmapFilters({ min_stars: '6', max_stars: '3' });
  assert.ok(b.errors.max_stars);
});

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateBeatmapset, validateBeatmap } = require('../src/services/beatmapValidation');
const { validateProfile } = require('../src/services/validation');

const set = { osu_set_id: '292301', title: 'Blue Zenith', artist: 'xi', mapper: 'Asphyxia', bpm: '200', length: '4:09', status: 'ranked' };

test('beatmapset: teisingi duomenys, trukmė m:ss paverčiama sekundėmis', () => {
  const { errors, data } = validateBeatmapset(set);
  assert.deepEqual(errors, {});
  assert.equal(data.length_sec, 249);
});

test('beatmapset: trukmė sekundėmis ir netinkami formatai', () => {
  assert.equal(validateBeatmapset({ ...set, length: '249' }).data.length_sec, 249);
  assert.ok(validateBeatmapset({ ...set, length: '4:75' }).errors.length);
  assert.ok(validateBeatmapset({ ...set, length: '0' }).errors.length);
});

test('beatmapset: privalomi laukai, neigiamas BPM, nežinomas statusas', () => {
  const { errors } = validateBeatmapset({ ...set, title: '', bpm: '-5', status: 'graveyard', osu_set_id: 'abc' });
  assert.ok(errors.title && errors.bpm && errors.status && errors.osu_set_id);
});

test('sudėtingumas: objektų negali būti daugiau nei max combo', () => {
  const ok = { osu_beatmap_id: '658127', difficulty_name: 'FOUR DIMENSIONS', star_rating: '7.51', max_combo: '2402', object_count: '1973' };
  assert.deepEqual(validateBeatmap(ok).errors, {});
  assert.ok(validateBeatmap({ ...ok, object_count: '3000' }).errors.object_count);
  assert.ok(validateBeatmap({ ...ok, star_rating: '25' }).errors.star_rating);
});

test('profilis: tikslas neprivalomas, bet turi būti 50–100', () => {
  assert.equal(validateProfile({ email: 'a@b.lt', target_accuracy: '' }).data.target_accuracy, null);
  assert.equal(validateProfile({ email: 'a@b.lt', target_accuracy: '97,5' }).data.target_accuracy, 97.5);
  assert.ok(validateProfile({ email: 'a@b.lt', target_accuracy: '120' }).errors.target_accuracy);
  assert.ok(validateProfile({ email: 'a@b.lt', target_accuracy: '30' }).errors.target_accuracy);
  assert.ok(validateProfile({ email: 'blogas', target_accuracy: '' }).errors.email);
});

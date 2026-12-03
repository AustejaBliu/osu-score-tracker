// Paleidimas: npm test
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { calculateAccuracy, calculateGrade } = require('../src/services/scoring');

const hits = (n300, n100 = 0, n50 = 0, nmiss = 0) => ({ n300, n100, n50, nmiss });

test('tikslumas: visi 300 = 100 %', () => {
  assert.equal(calculateAccuracy(hits(500)), 100);
});

test('tikslumas: mišrūs paspaudimai', () => {
  // (300·90 + 100·8 + 50·1) / (300·100) = 27850 / 30000 = 92.83 %
  assert.equal(calculateAccuracy(hits(90, 8, 1, 1)), 92.83);
});

test('tikslumas: tuščias įrašas negrąžina NaN', () => {
  assert.equal(calculateAccuracy(hits(0)), 0);
});

test('rangas: SS tik kai visi 300', () => {
  assert.equal(calculateGrade(hits(500)), 'SS');
});

test('rangas: S reikalauja >90 % 300, ≤1 % 50 ir 0 miss', () => {
  assert.equal(calculateGrade(hits(95, 5)), 'S');
  assert.equal(calculateGrade(hits(95, 4, 0, 1)), 'A'); // vienas miss → nebe S
  assert.equal(calculateGrade(hits(95, 3, 2)), 'A'); // 2 % 50-ų → nebe S
});

test('rangas: A, B, C, D ribos', () => {
  assert.equal(calculateGrade(hits(85, 15)), 'A');
  assert.equal(calculateGrade(hits(85, 14, 0, 1)), 'B');
  assert.equal(calculateGrade(hits(75, 25)), 'B');
  assert.equal(calculateGrade(hits(75, 24, 0, 1)), 'C');
  assert.equal(calculateGrade(hits(50, 50)), 'D');
});

// Progreso link tikslo skaičiavimas (be DB – importuojama tik grynoji funkcija)
test('progresas: dalis nuo tikslo ir trūkstami procentiniai punktai', () => {
  const { computeProgress } = require('../src/services/profileStats');
  assert.deepEqual(computeProgress(95, 97.5), { percent: 97.4, gap: 2.5, reached: false });
  assert.deepEqual(computeProgress(98, 97.5), { percent: 100, gap: 0, reached: true });
  assert.equal(computeProgress(95, null), null);
});

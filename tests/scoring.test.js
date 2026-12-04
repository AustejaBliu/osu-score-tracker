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

// hits(n300, n100, n50, nmiss); tikslumas = (300·a + 100·b + 50·c) / (300 · visi)
test('rangas (lazer): S – ≥ 95 % ir 0 miss', () => {
  assert.equal(calculateGrade(hits(37, 3)), 'S');        // lygiai 95.00 % – riba įskaičiuojama
  assert.equal(calculateGrade(hits(97, 2, 0, 1)), 'A');  // 97.67 %, bet vienas miss → A
  assert.equal(calculateGrade(hits(36, 4)), 'A');        // 93.33 %
});

test('rangas (lazer): A, B, C, D ribos pagal tikslumą', () => {
  assert.equal(calculateGrade(hits(36, 3, 0, 1)), 'A');  // 92.50 % su miss
  assert.equal(calculateGrade(hits(7, 3)), 'B');         // lygiai 80.00 %
  assert.equal(calculateGrade(hits(69, 31)), 'C');       // 79.33 %
  assert.equal(calculateGrade(hits(11, 9)), 'C');        // lygiai 70.00 %
  assert.equal(calculateGrade(hits(50, 50)), 'D');       // 66.67 %
});

// Progreso link tikslo skaičiavimas (be DB – importuojama tik grynoji funkcija)
test('progresas: dalis nuo tikslo ir trūkstami procentiniai punktai', () => {
  const { computeProgress } = require('../src/services/profileStats');
  assert.deepEqual(computeProgress(95, 97.5), { percent: 97.4, gap: 2.5, reached: false });
  assert.deepEqual(computeProgress(98, 97.5), { percent: 100, gap: 0, reached: true });
  assert.equal(computeProgress(95, null), null);
});

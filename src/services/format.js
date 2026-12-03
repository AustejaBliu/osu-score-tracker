// Reikšmių formatavimas šablonuose (prieinama kaip fmt.*).
const numberFormat = new Intl.NumberFormat('lt-LT');

module.exports = {
  // 258 → "4:18"
  length: (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`,
  // 1234567 → "1 234 567"
  number: (n) => numberFormat.format(n),
  stars: (s) => s.toFixed(2),
  accuracy: (a) => `${a.toFixed(2)} %`,
  status: (s) => ({ ranked: 'Ranked', approved: 'Approved', loved: 'Loved' })[s] ?? s,
};

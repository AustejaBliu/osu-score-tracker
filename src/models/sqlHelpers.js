// Pagalbinės funkcijos SQL užklausoms.

// LIKE paieškai: % ir _ naudotojo tekste turi reikšti pačius simbolius, o ne šablono ženklus.
// Naudojama kartu su ESCAPE '\' užklausoje.
function likePattern(text) {
  return '%' + String(text).replace(/[\\%_]/g, (ch) => '\\' + ch) + '%';
}

module.exports = { likePattern };

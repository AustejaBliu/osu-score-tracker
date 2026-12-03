// Sukuria duomenų bazę iš naujo: ištrina seną failą, įvykdo schema.sql ir įrašo pradinius duomenis.
// Paleidimas: npm run db:reset
const fs = require('node:fs');
const path = require('node:path');
const config = require('../src/config');
const { open } = require('../src/db');
const seed = require('./seed');

function createDatabase(dbPath) {
  for (const suffix of ['', '-wal', '-shm', '-journal']) {
    fs.rmSync(dbPath + suffix, { force: true });
  }
  const db = open(dbPath);
  db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  const counts = seed(db);
  db.close();
  return counts;
}

if (require.main === module) {
  const counts = createDatabase(config.dbPath);
  console.log('Duomenų bazė sukurta:', path.relative(config.rootDir, config.dbPath));
  console.table(counts);
}

module.exports = { createDatabase };

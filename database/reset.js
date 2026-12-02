// Sukuria duomenų bazę iš naujo: ištrina seną failą, įvykdo schema.sql ir įrašo pradinius duomenis.
// Paleidimas: npm run db:reset
const fs = require('node:fs');
const path = require('node:path');
const config = require('../src/config');
const { open } = require('../src/db');
const seed = require('./seed');

for (const suffix of ['', '-wal', '-shm', '-journal']) {
  fs.rmSync(config.dbPath + suffix, { force: true });
}

const db = open(config.dbPath);
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

const counts = seed(db);
db.close();

console.log('Duomenų bazė sukurta:', path.relative(config.rootDir, config.dbPath));
console.table(counts);

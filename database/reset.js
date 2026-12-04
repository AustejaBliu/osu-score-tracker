// Sukuria duomenų bazę iš naujo: ištrina seną failą, įvykdo schema.sql ir įrašo pradinius duomenis.
// Paleidimas: npm run db:reset
const fs = require('node:fs');
const path = require('node:path');
const paths = require('../src/paths');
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

// Ištrina programos įkeltas ekrano nuotraukas (UUID vardai) – nauja DB į jas nebenurodo
function clearUploads(dir) {
  if (!fs.existsSync(dir)) return 0;
  const uploaded = fs.readdirSync(dir).filter((f) => /^[0-9a-f-]{36}\.(png|jpg)$/.test(f));
  for (const f of uploaded) fs.rmSync(path.join(dir, f));
  return uploaded.length;
}

if (require.main === module) {
  const counts = createDatabase(paths.dbPath);
  const removed = clearUploads(paths.uploadsDir);
  console.log('Duomenų bazė sukurta:', path.relative(paths.rootDir, paths.dbPath));
  console.log('Ištrinta senų ekrano nuotraukų:', removed);
  console.table(counts);
}

module.exports = { createDatabase };

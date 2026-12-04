// Vienintelis prisijungimas prie SQLite duomenų bazės, naudojamas visoje programoje.
// Naudojamas Node.js įtaisytas modulis node:sqlite – nereikia jokių papildomų paketų ar kompiliavimo.
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const paths = require('./paths');

function open(dbPath) {
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON'); // SQLite išoriniai raktai pagal nutylėjimą išjungti
  return db;
}

// Vykdo funkciją vienoje transakcijoje: arba visi pakeitimai įrašomi, arba nė vienas.
function transaction(db, fn) {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

// Kai failas paleidžiamas kaip programa (ne iš reset.js), DB jau turi egzistuoti.
let db = null;
function get() {
  if (!db) {
    if (!fs.existsSync(paths.dbPath)) {
      console.error('Duomenų bazė nerasta. Pirmiausia paleiskite: npm run db:reset');
      process.exit(1);
    }
    db = open(paths.dbPath);
  }
  return db;
}

// Uždaro prisijungimą (naudoja testai, kad Windows leistų ištrinti laikiną DB failą)
function close() {
  if (db) {
    db.close();
    db = null;
  }
}

module.exports = { open, transaction, get, close };

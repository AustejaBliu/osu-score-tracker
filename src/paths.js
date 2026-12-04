// Kur saugoma duomenų bazė ir įkelti failai.
// Atskirai nuo config.js, kad automatiniai testai visada naudotų laikiną DB
// (DB_PATH, UPLOADS_DIR) ir niekada nepaliestų tikros database/app.sqlite.
const path = require('node:path');

const rootDir = path.join(__dirname, '..');

module.exports = {
  rootDir,
  dbPath: process.env.DB_PATH || path.join(rootDir, 'database', 'app.sqlite'),
  uploadsDir: process.env.UPLOADS_DIR || path.join(rootDir, 'uploads'),
};

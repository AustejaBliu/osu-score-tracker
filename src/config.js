// Visa konfigūracija vienoje vietoje. Reikšmės imamos iš .env failo (jei jis yra).
const fs = require('node:fs');
const path = require('node:path');

const rootDir = path.join(__dirname, '..');
const envFile = path.join(rootDir, '.env');
if (fs.existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const isProduction = process.env.NODE_ENV === 'production';

if (!process.env.SESSION_SECRET && isProduction) {
  throw new Error('SESSION_SECRET turi būti nustatytas produkcinėje aplinkoje.');
}

module.exports = {
  rootDir,
  isProduction,
  port: Number(process.env.PORT) || 3000,
  dbPath: path.join(rootDir, 'database', 'app.sqlite'),
  uploadsDir: path.join(rootDir, 'uploads'),
  sessionSecret: process.env.SESSION_SECRET || 'dev-only-secret-change-me',
  site: {
    name: 'osu! Score Tracker',
    author: 'Austėja',
    email: 'austeja.bliudziute@knf.stud.vu.lt',
    year: 2026,
  },
};

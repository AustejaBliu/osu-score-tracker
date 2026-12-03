// Ekrano nuotraukų įkėlimas.
// Saugumo sprendimai:
//  1. Failas pirmiausia laikomas atmintyje (ne diske), kol patikrinamas CSRF žetonas ir formos duomenys.
//  2. Tipas nustatomas iš failo turinio („magic bytes“), o ne iš pavadinimo ar naršyklės nurodyto MIME.
//  3. Failas pervadinamas atsitiktiniu vardu – naudotojo pateiktas vardas niekur nenaudojamas.
//  4. Failai saugomi uploads/ aplanke už public/ ribų ir pateikiami tik per maršrutą.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const multer = require('multer');
const config = require('../config');

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB

fs.mkdirSync(config.uploadsDir, { recursive: true });

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1, fields: 20 },
});

// Tarpinė PĮ: vienas failas lauke "screenshot". Klaidos nepertraukia užklausos –
// įrašomos į req.uploadError ir parodomos formoje prie lauko.
function receiveScreenshot(req, res, next) {
  upload.single('screenshot')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      req.uploadError = err.code === 'LIMIT_FILE_SIZE'
        ? 'Failas per didelis – daugiausia 2 MB.'
        : 'Nepavyko įkelti failo. Pasirinkite vieną PNG arba JPG paveikslėlį.';
      return next();
    }
    next(err);
  });
}

// Tikrasis failo tipas pagal pirmus baitus
function detectImageType(buffer) {
  if (!buffer || buffer.length < 8) return null;
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  return null;
}

// Grąžina klaidos tekstą arba null, jei failas tinkamas (arba jo nėra)
function checkScreenshot(req) {
  if (req.uploadError) return req.uploadError;
  if (!req.file || req.file.size === 0) return null;
  if (!detectImageType(req.file.buffer)) return 'Leidžiami tik PNG ir JPG paveikslėliai.';
  return null;
}

// Įrašo patikrintą failą į diską; grąžina naują failo vardą
function saveScreenshot(file) {
  const ext = detectImageType(file.buffer);
  const filename = `${crypto.randomUUID()}.${ext}`;
  fs.writeFileSync(path.join(config.uploadsDir, filename), file.buffer, { flag: 'wx' });
  return filename;
}

// Tik mūsų sugeneruoti vardai: UUID.png arba UUID.jpg (apsauga nuo ../ ir pan.)
const SAFE_NAME = /^[0-9a-f-]{36}\.(png|jpg)$/;

function screenshotPath(filename) {
  return SAFE_NAME.test(filename ?? '') ? path.join(config.uploadsDir, filename) : null;
}

function deleteScreenshot(filename) {
  const p = screenshotPath(filename);
  if (p) fs.rmSync(p, { force: true });
}

module.exports = { receiveScreenshot, checkScreenshot, saveScreenshot, screenshotPath, deleteScreenshot, MAX_BYTES };

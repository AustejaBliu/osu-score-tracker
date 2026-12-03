// Rezultatų CRUD. Žaidėjas valdo tik savo rezultatus; administratorius gali juos šalinti (moderavimas).
const express = require('express');
const scores = require('../models/scoreModel');
const beatmaps = require('../models/beatmapModel');
const { requireAuth } = require('../middleware/auth');
const { verifyCsrf } = require('../middleware/csrf');
const { validateScore, dbErrorToFieldError, today, OSU_RELEASE } = require('../services/scoreValidation');
const { parseScoreFilters, hasActiveFilters, GRADES } = require('../services/filters');
const upload = require('../services/upload');

const router = express.Router();

const toId = (value) => (/^\d{1,9}$/.test(value) ? Number(value) : null);

// Teisės
const isOwner = (user, score) => Boolean(user) && score.user_id === user.id;
const canDelete = (user, score) => isOwner(user, score) || user?.role === 'admin';

function forbidden(res) {
  res.status(403).render('pages/error', {
    title: 'Prieiga uždrausta', status: 403, message: 'Galite keisti tik savo rezultatus.',
  });
}

// Užkrauna rezultatą pagal :id į req.score arba grąžina 404
function loadScore(req, res, next) {
  const id = toId(req.params.id);
  req.score = id ? scores.getById(id) : null;
  if (!req.score) return next('route'); // → 404
  next();
}

function renderForm(res, status, { mode, values, errors, score = null }) {
  res.status(status).render('pages/scores/form', {
    title: mode === 'create' ? 'Naujas rezultatas' : 'Redaguoti rezultatą',
    mode, values, errors, score,
    beatmapOptions: beatmaps.listForSelect(),
    today: today(),
    minDate: OSU_RELEASE,
    maxMb: upload.MAX_BYTES / 1024 / 1024,
  });
}

// ===== Mano rezultatai (sąrašas + paieška + suvestinė) =====
router.get('/mano-rezultatai', requireAuth, (req, res) => {
  const { values, filters, errors } = parseScoreFilters(req.query);
  res.render('pages/scores/list', {
    title: 'Mano rezultatai',
    values, errors, grades: GRADES,
    list: scores.listByUser(req.user.id, filters),
    summary: scores.summaryByUser(req.user.id, filters),
    filtered: hasActiveFilters(filters),
  });
});

// ===== Kūrimas =====
router.get('/rezultatai/naujas', requireAuth, (req, res) => {
  const preselect = toId(req.query.beatmap);
  renderForm(res, 200, {
    mode: 'create',
    values: { beatmap_id: preselect ? String(preselect) : '', played_at: today(), n100: '0', n50: '0', nmiss: '0' },
    errors: {},
  });
});

router.post('/rezultatai', requireAuth, upload.receiveScreenshot, verifyCsrf, (req, res) => {
  const { values, errors, data } = validateScore(req.body, beatmaps.getBeatmapById);
  const fileError = upload.checkScreenshot(req);
  if (fileError) errors.screenshot = fileError;

  if (Object.keys(errors).length > 0) {
    return renderForm(res, 422, { mode: 'create', values, errors });
  }

  const screenshot = req.file?.size ? upload.saveScreenshot(req.file) : null;
  let id;
  try {
    id = scores.create({ ...data, user_id: req.user.id, screenshot_path: screenshot });
  } catch (err) {
    upload.deleteScreenshot(screenshot); // DB įrašas nepavyko – nepaliekame „našlaičio“ failo
    const fieldErrors = dbErrorToFieldError(err);
    if (fieldErrors) return renderForm(res, 422, { mode: 'create', values, errors: fieldErrors });
    throw err;
  }

  req.session.flash = { type: 'success', message: `Rezultatas išsaugotas: ${data.accuracy.toFixed(2)} %, rangas ${data.grade}.` };
  res.redirect(`/rezultatai/${id}`);
});

// ===== Peržiūra (vieša – rezultatai matomi ir lyderių lentelėse) =====
router.get('/rezultatai/:id', loadScore, (req, res) => {
  res.render('pages/scores/detail', {
    title: `${req.score.username}: ${req.score.title}`,
    score: req.score,
    canEdit: isOwner(req.user, req.score),
    canDelete: canDelete(req.user, req.score),
  });
});

router.get('/rezultatai/:id/nuotrauka', loadScore, (req, res, next) => {
  const filePath = upload.screenshotPath(req.score.screenshot_path);
  if (!filePath) return next('route');
  res.sendFile(filePath, { headers: { 'Cache-Control': 'private, max-age=3600' } }, (err) => {
    if (err && !res.headersSent) next('route'); // failas dingo iš disko → 404
  });
});

// ===== Redagavimas (tik savininkas) =====
router.get('/rezultatai/:id/redaguoti', requireAuth, loadScore, (req, res) => {
  if (!isOwner(req.user, req.score)) return forbidden(res);
  const s = req.score;
  renderForm(res, 200, {
    mode: 'edit',
    score: s,
    values: {
      beatmap_id: String(s.beatmap_id), score: String(s.score), n300: String(s.n300), n100: String(s.n100),
      n50: String(s.n50), nmiss: String(s.nmiss), combo: String(s.combo), played_at: s.played_at,
    },
    errors: {},
  });
});

router.post('/rezultatai/:id', requireAuth, loadScore, upload.receiveScreenshot, verifyCsrf, (req, res) => {
  if (!isOwner(req.user, req.score)) return forbidden(res);
  const old = req.score;

  const { values, errors, data } = validateScore(req.body, beatmaps.getBeatmapById);
  const fileError = upload.checkScreenshot(req);
  if (fileError) errors.screenshot = fileError;
  if (Object.keys(errors).length > 0) {
    return renderForm(res, 422, { mode: 'edit', score: old, values, errors });
  }

  // Nuotrauka: nauja pakeičia seną; pažymėjus „pašalinti“ – ištrinama; kitaip lieka sena
  const removeOld = req.body.remove_screenshot === '1';
  const newFile = req.file?.size ? upload.saveScreenshot(req.file) : null;
  const screenshot = newFile ?? (removeOld ? null : old.screenshot_path);

  try {
    scores.update(old.id, { ...data, screenshot_path: screenshot });
  } catch (err) {
    upload.deleteScreenshot(newFile);
    const fieldErrors = dbErrorToFieldError(err);
    if (fieldErrors) return renderForm(res, 422, { mode: 'edit', score: old, values, errors: fieldErrors });
    throw err;
  }
  if (old.screenshot_path && old.screenshot_path !== screenshot) upload.deleteScreenshot(old.screenshot_path);

  req.session.flash = { type: 'success', message: 'Rezultatas atnaujintas.' };
  res.redirect(`/rezultatai/${old.id}`);
});

// ===== Šalinimas su patvirtinimu (savininkas arba administratorius) =====
router.get('/rezultatai/:id/trinti', requireAuth, loadScore, (req, res) => {
  if (!canDelete(req.user, req.score)) return forbidden(res);
  res.render('pages/scores/confirmDelete', { title: 'Ištrinti rezultatą', score: req.score });
});

router.post('/rezultatai/:id/trinti', requireAuth, loadScore, (req, res) => {
  if (!canDelete(req.user, req.score)) return forbidden(res);
  scores.remove(req.score.id);
  upload.deleteScreenshot(req.score.screenshot_path);

  req.session.flash = { type: 'success', message: 'Rezultatas ištrintas.' };
  // Savininkas grįžta į savo sąrašą, administratorius – į beatmap'o puslapį
  res.redirect(isOwner(req.user, req.score) ? '/mano-rezultatai' : `/beatmaps/${req.score.set_id}`);
});

module.exports = router;

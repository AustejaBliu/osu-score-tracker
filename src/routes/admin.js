// Administravimas: beatmap'ų katalogo CRUD ir žaidėjų šalinimas.
// Visi šio failo maršrutai pasiekiami tik administratoriui (žr. router.use žemiau).
const express = require('express');
const { requireRole } = require('../middleware/auth');
const beatmaps = require('../models/beatmapModel');
const users = require('../models/userModel');
const stats = require('../models/statsModel');
const { validateBeatmapset, validateBeatmap, formatLength } = require('../services/beatmapValidation');
const { STATUSES } = require('../services/filters');
const upload = require('../services/upload');

const router = express.Router();
router.use(requireRole('admin'));

const toId = (value) => (/^\d{1,9}$/.test(value) ? Number(value) : null);
const flash = (req, type, message) => { req.session.flash = { type, message }; };

// ===== Skydelis =====
router.get('/', (req, res) => {
  res.render('pages/admin/dashboard', { title: 'Administravimas', overview: stats.getOverview() });
});

// ===== Beatmapset'ai (dainos) =====
router.get('/beatmaps', (req, res) => {
  res.render('pages/admin/sets', { title: 'Beatmap\'ų katalogas', sets: beatmaps.adminList() });
});

function renderSetForm(res, status, { set = null, values, errors }) {
  res.status(status).render('pages/admin/setForm', {
    title: set ? `Redaguoti: ${set.title}` : 'Nauja daina', set, values, errors, statuses: STATUSES,
  });
}

function checkSetUnique(data, errors, exceptId = 0) {
  if (!errors.osu_set_id && beatmaps.osuSetIdTaken(data.osu_set_id, exceptId)) {
    errors.osu_set_id = 'Daina su tokiu osu! ID jau yra kataloge.';
  }
}

router.get('/beatmaps/naujas', (req, res) => {
  renderSetForm(res, 200, { values: { status: 'ranked' }, errors: {} });
});

router.post('/beatmaps', (req, res) => {
  const { values, errors, data } = validateBeatmapset(req.body);
  checkSetUnique(data, errors);
  if (Object.keys(errors).length) return renderSetForm(res, 422, { values, errors });

  const id = beatmaps.createSet({ ...data, created_by: req.user.id });
  flash(req, 'success', `Daina „${data.title}“ pridėta. Dabar pridėkite jos sudėtingumus.`);
  res.redirect(`/admin/beatmaps/${id}`);
});

// Užkrauna dainą į req.set
function loadSet(req, res, next) {
  const id = toId(req.params.id);
  req.set = id ? beatmaps.getSetWithBeatmaps(id) : null;
  if (!req.set) return next('route');
  next();
}

router.get('/beatmaps/:id', loadSet, (req, res) => {
  const s = req.set;
  renderSetForm(res, 200, {
    set: s,
    values: {
      osu_set_id: String(s.osu_set_id), title: s.title, artist: s.artist, mapper: s.mapper,
      bpm: String(s.bpm), length: formatLength(s.length_sec), status: s.status,
    },
    errors: {},
  });
});

router.post('/beatmaps/:id', loadSet, (req, res) => {
  const { values, errors, data } = validateBeatmapset(req.body);
  checkSetUnique(data, errors, req.set.id);
  if (Object.keys(errors).length) return renderSetForm(res, 422, { set: req.set, values, errors });

  beatmaps.updateSet(req.set.id, data);
  flash(req, 'success', 'Dainos duomenys atnaujinti.');
  res.redirect(`/admin/beatmaps/${req.set.id}`);
});

router.get('/beatmaps/:id/trinti', loadSet, (req, res) => {
  res.render('pages/admin/confirmDelete', {
    title: 'Ištrinti dainą',
    what: `${req.set.artist} – ${req.set.title}`,
    details: `Kartu bus ištrinti visi jos sudėtingumai (${req.set.beatmaps.length}).`,
    scoreCount: beatmaps.setScoreCount(req.set.id),
    action: `/admin/beatmaps/${req.set.id}/trinti`,
    back: `/admin/beatmaps/${req.set.id}`,
  });
});

router.post('/beatmaps/:id/trinti', loadSet, (req, res) => {
  // Apsauga nuo „našlaičių“: dainos su rezultatais ištrinti negalima (DB taip pat turi RESTRICT)
  if (beatmaps.setScoreCount(req.set.id) > 0) {
    flash(req, 'error', 'Šios dainos ištrinti negalima – jos sudėtingumuose yra žaidėjų rezultatų.');
    return res.redirect(`/admin/beatmaps/${req.set.id}`);
  }
  beatmaps.deleteSet(req.set.id);
  flash(req, 'success', `Daina „${req.set.title}“ ištrinta.`);
  res.redirect('/admin/beatmaps');
});

// ===== Sudėtingumai =====
function loadBeatmap(req, res, next) {
  const id = toId(req.params.id);
  req.beatmap = id ? beatmaps.getBeatmapById(id) : null;
  if (!req.beatmap) return next('route');
  req.beatmap.score_count = beatmaps.beatmapScoreCount(req.beatmap.id);
  next();
}

function renderBeatmapForm(res, status, { set, beatmap = null, values, errors }) {
  res.status(status).render('pages/admin/beatmapForm', {
    title: beatmap ? `Redaguoti sudėtingumą: ${beatmap.difficulty_name}` : 'Naujas sudėtingumas',
    set, beatmap, values, errors,
    locked: Boolean(beatmap && beatmap.score_count > 0),
  });
}

function checkBeatmapUnique(setId, data, errors, exceptId = 0) {
  if (!errors.osu_beatmap_id && beatmaps.osuBeatmapIdTaken(data.osu_beatmap_id, exceptId)) {
    errors.osu_beatmap_id = 'Sudėtingumas su tokiu osu! ID jau yra kataloge.';
  }
  if (!errors.difficulty_name && beatmaps.diffNameTaken(setId, data.difficulty_name, exceptId)) {
    errors.difficulty_name = 'Ši daina jau turi tokio pavadinimo sudėtingumą.';
  }
}

router.get('/beatmaps/:id/sudetingumai/naujas', loadSet, (req, res) => {
  renderBeatmapForm(res, 200, { set: req.set, values: {}, errors: {} });
});

router.post('/beatmaps/:id/sudetingumai', loadSet, (req, res) => {
  const { values, errors, data } = validateBeatmap(req.body);
  checkBeatmapUnique(req.set.id, data, errors);
  if (Object.keys(errors).length) return renderBeatmapForm(res, 422, { set: req.set, values, errors });

  beatmaps.createBeatmap({ ...data, set_id: req.set.id });
  flash(req, 'success', `Sudėtingumas „${data.difficulty_name}“ pridėtas.`);
  res.redirect(`/admin/beatmaps/${req.set.id}`);
});

router.get('/sudetingumai/:id/redaguoti', loadBeatmap, (req, res) => {
  const b = req.beatmap;
  renderBeatmapForm(res, 200, {
    set: beatmaps.getSetWithBeatmaps(b.set_id),
    beatmap: b,
    values: {
      osu_beatmap_id: String(b.osu_beatmap_id), difficulty_name: b.difficulty_name,
      star_rating: String(b.star_rating), max_combo: String(b.max_combo), object_count: String(b.object_count),
    },
    errors: {},
  });
});

router.post('/sudetingumai/:id', loadBeatmap, (req, res) => {
  const b = req.beatmap;
  const set = beatmaps.getSetWithBeatmaps(b.set_id);
  const { values, errors, data } = validateBeatmap(req.body);
  checkBeatmapUnique(b.set_id, data, errors, b.id);

  // Jei jau yra rezultatų, objektų skaičiaus ir max combo keisti negalima (DB trigeris tai irgi saugo)
  if (b.score_count > 0 && (data.max_combo !== b.max_combo || data.object_count !== b.object_count)) {
    errors.object_count = 'Šis sudėtingumas turi rezultatų, todėl objektų skaičiaus ir max combo keisti negalima.';
  }
  if (Object.keys(errors).length) return renderBeatmapForm(res, 422, { set, beatmap: b, values, errors });

  beatmaps.updateBeatmap(b.id, data);
  flash(req, 'success', 'Sudėtingumas atnaujintas.');
  res.redirect(`/admin/beatmaps/${b.set_id}`);
});

router.get('/sudetingumai/:id/trinti', loadBeatmap, (req, res) => {
  const b = req.beatmap;
  res.render('pages/admin/confirmDelete', {
    title: 'Ištrinti sudėtingumą',
    what: `${b.artist} – ${b.title} [${b.difficulty_name}]`,
    details: null,
    scoreCount: b.score_count,
    action: `/admin/sudetingumai/${b.id}/trinti`,
    back: `/admin/beatmaps/${b.set_id}`,
  });
});

router.post('/sudetingumai/:id/trinti', loadBeatmap, (req, res) => {
  const b = req.beatmap;
  if (b.score_count > 0) {
    flash(req, 'error', 'Šio sudėtingumo ištrinti negalima – jame yra žaidėjų rezultatų.');
    return res.redirect(`/admin/beatmaps/${b.set_id}`);
  }
  beatmaps.deleteBeatmap(b.id);
  flash(req, 'success', `Sudėtingumas „${b.difficulty_name}“ ištrintas.`);
  res.redirect(`/admin/beatmaps/${b.set_id}`);
});

// ===== Naudotojai =====
router.get('/naudotojai', (req, res) => {
  res.render('pages/admin/users', { title: 'Naudotojai', list: users.listWithCounts() });
});

function loadPlayer(req, res, next) {
  const id = toId(req.params.id);
  req.player = id ? users.findById(id) : null;
  if (!req.player) return next('route');
  next();
}

const cannotDelete = (req) => req.player.role === 'admin'; // administratorių per UI šalinti negalima

router.get('/naudotojai/:id/trinti', loadPlayer, (req, res) => {
  if (cannotDelete(req)) {
    flash(req, 'error', 'Administratoriaus paskyros ištrinti negalima.');
    return res.redirect('/admin/naudotojai');
  }
  const scoreCount = users.listWithCounts().find((u) => u.id === req.player.id)?.score_count ?? 0;
  res.render('pages/admin/confirmDelete', {
    title: 'Ištrinti žaidėją',
    what: `${req.player.username} (${req.player.email})`,
    details: `Kartu bus ištrinti visi žaidėjo rezultatai (${scoreCount}) ir jų ekrano nuotraukos.`,
    scoreCount: 0,
    action: `/admin/naudotojai/${req.player.id}/trinti`,
    back: '/admin/naudotojai',
  });
});

router.post('/naudotojai/:id/trinti', loadPlayer, (req, res) => {
  if (cannotDelete(req)) {
    flash(req, 'error', 'Administratoriaus paskyros ištrinti negalima.');
    return res.redirect('/admin/naudotojai');
  }
  const files = users.screenshotsOf(req.player.id); // failų vardus paimame prieš ištrinant įrašus
  users.remove(req.player.id);
  files.forEach(upload.deleteScreenshot);
  flash(req, 'success', `Žaidėjas ${req.player.username} ir jo rezultatai ištrinti.`);
  res.redirect('/admin/naudotojai');
});

module.exports = router;

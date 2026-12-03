// Vieši beatmap'ų puslapiai ir JSON paieška rezultato formai.
const express = require('express');
const beatmaps = require('../models/beatmapModel');
const { parseBeatmapFilters, hasActiveFilters, STATUSES } = require('../services/filters');

const router = express.Router();

// Teigiamas sveikasis skaičius iš URL (/beatmaps/abc → 404, o ne klaida)
const toId = (value) => (/^\d{1,9}$/.test(value) ? Number(value) : null);

router.get('/beatmaps', (req, res) => {
  const { values, filters, errors } = parseBeatmapFilters(req.query);
  res.render('pages/beatmaps/list', {
    title: 'Beatmap\'ai',
    values,
    errors,
    statuses: STATUSES,
    sets: beatmaps.searchSets(filters),
    filtered: hasActiveFilters(filters),
  });
});

router.get('/beatmaps/:id', (req, res, next) => {
  const id = toId(req.params.id);
  const set = id && beatmaps.getSetWithBeatmaps(id);
  if (!set) return next(); // → 404

  // Kurio sudėtingumo lyderių lentelę rodyti: ?diff=ID arba sunkiausio
  const diffId = toId(req.query.diff);
  const selected = set.beatmaps.find((b) => b.id === diffId) ?? set.beatmaps.at(-1);

  res.render('pages/beatmaps/detail', {
    title: `${set.artist} – ${set.title}`,
    set,
    selected,
    leaderboard: selected ? beatmaps.getLeaderboard(selected.id, 10) : [],
  });
});

// Asinchroninė paieška (fetch) rezultato formoje. Grąžina tik viešus duomenis.
router.get('/api/beatmaps/search', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
  if (q.length < 2) return res.json({ results: [] });
  const results = beatmaps.searchForPicker(q).map((b) => ({
    id: b.id,
    label: `${b.artist} – ${b.title} [${b.difficulty_name}] ★${b.star_rating.toFixed(2)}`,
    objectCount: b.object_count,
    maxCombo: b.max_combo,
  }));
  res.json({ results });
});

module.exports = router;

// Prisijungusio naudotojo ir administratoriaus puslapiai.
// Profilis bus papildytas statistika, o administravimas – beatmap'ų valdymu.
const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const stats = require('../models/statsModel');

const router = express.Router();

router.get('/profilis', requireAuth, (req, res) => {
  res.render('pages/profile', { title: 'Mano profilis' });
});

router.get('/admin', requireRole('admin'), (req, res) => {
  res.render('pages/admin', { title: 'Administravimas', overview: stats.getOverview() });
});

module.exports = router;

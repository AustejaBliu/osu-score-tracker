// Vieši informaciniai puslapiai ir temos pasirinkimas.
const express = require('express');
const stats = require('../models/statsModel');

const router = express.Router();
const THEMES = ['light', 'dark'];
const ONE_YEAR = 365 * 24 * 60 * 60 * 1000;

router.get('/', (req, res) => {
  res.render('pages/home', {
    title: 'Pradžia',
    overview: stats.getOverview(),
    latestScores: stats.getLatestScores(5),
  });
});

router.get('/apie', (req, res) => {
  res.render('pages/about', { title: 'Apie projektą' });
});

// Temos pasirinkimas išsaugomas slapuke 1 metams (veikia ir neprisijungus).
// POST su CSRF žetonu, nes keičia būseną.
router.post('/tema', (req, res) => {
  const theme = THEMES.includes(req.body.theme) ? req.body.theme : 'light';
  res.cookie('theme', theme, {
    maxAge: ONE_YEAR,
    httpOnly: true,   // tema skaitoma tik serveryje
    sameSite: 'lax',
  });
  // Grįžtame į tą patį puslapį (tik vidiniai adresai)
  const back = typeof req.body.back === 'string' && /^\/(?!\/)/.test(req.body.back) ? req.body.back : '/';
  res.redirect(back);
});

module.exports = { router, THEMES };

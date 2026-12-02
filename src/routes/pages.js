// Vieši informaciniai puslapiai.
const express = require('express');
const stats = require('../models/statsModel');

const router = express.Router();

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

module.exports = router;

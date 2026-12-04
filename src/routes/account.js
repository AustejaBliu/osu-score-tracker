// Prisijungusio naudotojo profilis, tikslumo tikslas ir spausdinama ataskaita.
const express = require('express');
const { requireAuth } = require('../middleware/auth');
const users = require('../models/userModel');
const { validateProfile } = require('../services/validation');
const { buildPlayerStats } = require('../services/profileStats');

const router = express.Router();

function renderProfile(res, status, { values, errors }) {
  res.status(status).render('pages/profile', {
    title: 'Mano profilis',
    stats: buildPlayerStats(res.locals.currentUser),
    values,
    errors,
  });
}

router.get('/profilis', requireAuth, (req, res) => {
  renderProfile(res, 200, {
    values: {
      target_accuracy: req.user.target_accuracy != null ? String(req.user.target_accuracy) : '',
    },
    errors: {},
  });
});

router.post('/profilis', requireAuth, (req, res) => {
  const { values, errors, data } = validateProfile(req.body);
  if (Object.keys(errors).length > 0) return renderProfile(res, 422, { values, errors });

  users.updateTarget(req.user.id, data.target_accuracy);
  req.session.flash = { type: 'success', message: 'Tikslumo tikslas išsaugotas.' };
  res.redirect('/profilis');
});

// Spausdinama ataskaita „Žaidėjo pasiekimų ir įgūdžių suvestinė“
router.get('/profilis/ataskaita', requireAuth, (req, res) => {
  res.render('pages/report', {
    title: 'Žaidėjo pasiekimų ir įgūdžių suvestinė',
    stats: buildPlayerStats(req.user),
    generatedAt: new Date().toLocaleString('lt-LT', { dateStyle: 'long', timeStyle: 'short' }),
  });
});

module.exports = router;

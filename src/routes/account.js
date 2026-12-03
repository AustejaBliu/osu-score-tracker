// Prisijungusio naudotojo profilis, jo redagavimas ir spausdinama ataskaita.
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
      email: req.user.email,
      target_accuracy: req.user.target_accuracy != null ? String(req.user.target_accuracy) : '',
    },
    errors: {},
  });
});

router.post('/profilis', requireAuth, (req, res) => {
  const { values, errors, data } = validateProfile(req.body);
  if (!errors.email && users.emailTakenByOther(data.email, req.user.id)) {
    errors.email = 'Šis el. paštas jau naudojamas kitos paskyros.';
  }
  if (Object.keys(errors).length > 0) return renderProfile(res, 422, { values, errors });

  users.updateProfile(req.user.id, data);
  req.session.flash = { type: 'success', message: 'Profilis atnaujintas.' };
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

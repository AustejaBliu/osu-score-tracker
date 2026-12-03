// Registracija, prisijungimas ir atsijungimas.
const express = require('express');
const bcrypt = require('bcryptjs');
const users = require('../models/userModel');
const { validateRegistration, validateLogin, PASSWORD_MIN } = require('../services/validation');
const { requireGuest, requireAuth } = require('../middleware/auth');
const limiter = require('../middleware/loginLimiter');

const router = express.Router();
const BCRYPT_COST = 12;

// Kai naudotojas nerastas, vis tiek tikriname slaptažodį su „netikru“ hash'u,
// kad atsakymo laikas neišduotų, ar toks naudotojas egzistuoja.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', BCRYPT_COST);

// Nauja sesija po prisijungimo – apsauga nuo sesijos fiksavimo (session fixation).
function startSession(req, userId) {
  const returnTo = req.session.returnTo;
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      req.session.userId = userId;
      resolve(returnTo);
    });
  });
}

// Leidžiame grįžti tik į vidinius adresus (ne į kitą svetainę, pvz. //blogas.lt).
const safeReturnTo = (url) => (typeof url === 'string' && url.startsWith('/') && !url.startsWith('//') ? url : '/');

// ===== Registracija =====
router.get('/registracija', requireGuest, (req, res) => {
  res.render('pages/register', {
    title: 'Registracija', values: {}, errors: {}, passwordMin: PASSWORD_MIN,
  });
});

router.post('/registracija', requireGuest, async (req, res) => {
  const { values, password, errors } = validateRegistration(req.body);

  if (!errors.username && users.usernameExists(values.username)) {
    errors.username = 'Toks naudotojo vardas jau užimtas.';
  }
  if (!errors.email && users.emailExists(values.email)) {
    errors.email = 'Šis el. paštas jau užregistruotas.';
  }

  if (Object.keys(errors).length > 0) {
    // Slaptažodžio laukų atgal neužpildome.
    return res.status(422).render('pages/register', {
      title: 'Registracija', values, errors, passwordMin: PASSWORD_MIN,
    });
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const userId = users.create({ ...values, passwordHash });

  await startSession(req, userId);
  req.session.flash = { type: 'success', message: `Sveiki, ${values.username}! Paskyra sukurta.` };
  res.redirect('/');
});

// ===== Prisijungimas =====
router.get('/prisijungti', requireGuest, (req, res) => {
  res.render('pages/login', { title: 'Prisijungimas', values: {}, errors: {}, formError: null });
});

router.post('/prisijungti', requireGuest, async (req, res) => {
  const { values, password, errors } = validateLogin(req.body);
  const renderError = (status, formError) =>
    res.status(status).render('pages/login', { title: 'Prisijungimas', values, errors, formError });

  if (Object.keys(errors).length > 0) return renderError(422, null);

  if (limiter.isBlocked(req, values.login)) {
    return renderError(429, 'Per daug nesėkmingų bandymų. Pabandykite po 15 minučių.');
  }

  const user = users.findForLogin(values.login);
  const ok = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);

  if (!user || !ok) {
    limiter.recordFailure(req, values.login);
    // Bendras pranešimas – neišduodame, ar egzistuoja toks naudotojas.
    return renderError(401, 'Neteisingas naudotojo vardas / el. paštas arba slaptažodis.');
  }

  limiter.reset(req, values.login);
  const returnTo = await startSession(req, user.id);
  req.session.flash = { type: 'success', message: `Sveiki sugrįžę, ${user.username}!` };
  res.redirect(safeReturnTo(returnTo));
});

// ===== Atsijungimas (tik POST su CSRF žetonu, kad svetimas puslapis negalėtų atjungti) =====
router.post('/atsijungti', requireAuth, (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('sid');
    res.redirect('/');
  });
});

module.exports = router;

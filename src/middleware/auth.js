// Autentifikavimas (kas tu esi) ir autorizavimas (ką gali daryti).
const users = require('../models/userModel');

// Kiekvienai užklausai: jei sesijoje yra userId, užkrauname naudotoją iš DB.
// Rolė imama iš DB (ne iš sesijos), todėl ištrintas naudotojas iškart netenka prieigos.
function loadUser(req, res, next) {
  const userId = req.session.userId;
  req.user = userId ? users.findById(userId) ?? null : null;
  if (userId && !req.user) delete req.session.userId; // naudotojas ištrintas
  res.locals.currentUser = req.user;
  next();
}

// Tik prisijungusiems. Svečias nukreipiamas į prisijungimą ir po jo grąžinamas atgal.
function requireAuth(req, res, next) {
  if (req.user) return next();
  if (req.method === 'GET') req.session.returnTo = req.originalUrl;
  req.session.flash = { type: 'info', message: 'Prisijunkite, kad galėtumėte tęsti.' };
  res.redirect('/prisijungti');
}

// Tik nurodytai rolei. Prisijungusiam be teisių – 403.
function requireRole(role) {
  return (req, res, next) => {
    if (!req.user) return requireAuth(req, res, next);
    if (req.user.role === role) return next();
    res.status(403).render('pages/error', {
      title: 'Prieiga uždrausta',
      status: 403,
      message: 'Neturite teisių peržiūrėti šio puslapio.',
    });
  };
}

// Tik svečiams (pvz., prisijungusiam nereikia registracijos formos).
function requireGuest(req, res, next) {
  if (!req.user) return next();
  res.redirect('/');
}

module.exports = { loadUser, requireAuth, requireRole, requireGuest };

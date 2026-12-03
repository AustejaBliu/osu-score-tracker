// Vienkartiniai pranešimai po peradresavimo (Post/Redirect/Get).
// Maršrute: req.session.flash = { type: 'success', message: '...' }; tada res.redirect(...)
function flash(req, res, next) {
  res.locals.flash = req.session?.flash ?? null;
  if (req.session?.flash) delete req.session.flash;
  next();
}

module.exports = flash;

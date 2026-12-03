// CSRF apsauga (Synchronizer Token Pattern): žetonas saugomas sesijoje,
// kiekviena POST forma turi paslėptą lauką _csrf su tuo pačiu žetonu.
const { csrfSync } = require('csrf-sync');

const { csrfSynchronisedProtection, generateToken } = csrfSync({
  getTokenFromRequest: (req) => req.body?._csrf,
});

// Šablonuose: <input type="hidden" name="_csrf" value="<%= csrfToken() %>">
// Funkcija (o ne reikšmė), kad sesija būtų kuriama tik puslapiams, kuriuose yra forma.
function exposeToken(req, res, next) {
  res.locals.csrfToken = () => generateToken(req);
  next();
}

module.exports = { csrfProtection: csrfSynchronisedProtection, exposeToken };

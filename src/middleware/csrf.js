// CSRF apsauga (Synchronizer Token Pattern): žetonas saugomas sesijoje,
// kiekviena POST forma turi paslėptą lauką _csrf su tuo pačiu žetonu.
const { csrfSync } = require('csrf-sync');

const { csrfSynchronisedProtection, generateToken } = csrfSync({
  getTokenFromRequest: (req) => req.body?._csrf,
});

// Formos su failais (multipart) – jų turinį perskaito multer tik maršrute,
// todėl šiems keliams CSRF tikrinamas maršrute PO failo priėmimo (žr. routes/scores.js).
// Visiems kitiems multipart užklausoms CSRF tikrinamas kaip įprasta (be _csrf → 403).
const MULTIPART_ROUTES = [/^\/rezultatai$/, /^\/rezultatai\/\d+$/];

function globalCsrf(req, res, next) {
  const deferred = req.method === 'POST'
    && req.is('multipart/form-data')
    && MULTIPART_ROUTES.some((re) => re.test(req.path));
  if (deferred) return next();
  csrfSynchronisedProtection(req, res, next);
}

// Šablonuose: <input type="hidden" name="_csrf" value="<%= csrfToken() %>">
// Funkcija (o ne reikšmė), kad sesija būtų kuriama tik puslapiams, kuriuose yra forma.
function exposeToken(req, res, next) {
  res.locals.csrfToken = () => generateToken(req);
  next();
}

module.exports = { csrfProtection: globalCsrf, verifyCsrf: csrfSynchronisedProtection, exposeToken };

// Programos įėjimo taškas: Express konfigūracija, tarpinė programinė įranga ir maršrutai.
const path = require('node:path');
const express = require('express');
const session = require('express-session');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const config = require('./config');
const { loadUser } = require('./middleware/auth');
const { csrfProtection, exposeToken } = require('./middleware/csrf');
const flash = require('./middleware/flash');
const { THEMES } = require('./routes/pages');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.disable('x-powered-by');
app.locals.fmt = require('./services/format'); // fmt.number(), fmt.length() ir kt. šablonuose

// Saugumo antraštės (CSP, X-Frame-Options ir kt.).
// upgrade-insecure-requests išjungiamas lokaliai, nes localhost veikia per HTTP.
app.use(helmet({
  contentSecurityPolicy: {
    directives: { upgradeInsecureRequests: config.isProduction ? [] : null },
  },
}));
app.use(express.static(path.join(config.rootDir, 'public')));
app.use(express.urlencoded({ extended: false, limit: '20kb' }));
app.use(cookieParser());

app.use(session({
  name: 'sid',
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,           // JavaScript negali perskaityti sesijos slapuko
    sameSite: 'lax',          // papildoma apsauga nuo CSRF
    secure: config.isProduction,
    maxAge: 1000 * 60 * 60 * 4, // 4 val.
  },
}));

// Kintamieji, prieinami visuose šablonuose
app.use((req, res, next) => {
  res.locals.site = config.site;
  res.locals.currentPath = req.path;
  // Kur grįžti po temos keitimo: po POST (pvz., formos su klaidomis) – į pradžią
  res.locals.currentUrl = req.method === 'GET' ? req.originalUrl : '/';
  // Tema iš slapuko; leidžiamos tik žinomos reikšmės
  res.locals.theme = THEMES.includes(req.cookies.theme) ? req.cookies.theme : 'light';
  next();
});

app.use(loadUser);     // req.user ir currentUser šablonuose
app.use(flash);        // vienkartiniai pranešimai
app.use(exposeToken);  // csrfToken() šablonuose
app.use(csrfProtection); // visi POST/PUT/DELETE turi turėti galiojantį CSRF žetoną

app.use('/', require('./routes/pages').router);
app.use('/', require('./routes/auth'));
app.use('/', require('./routes/account'));
app.use('/', require('./routes/beatmaps'));
app.use('/', require('./routes/scores'));
app.use('/admin', require('./routes/admin'));

// 404 – maršrutas nerastas
app.use((req, res) => {
  res.status(404).render('pages/error', {
    title: 'Puslapis nerastas',
    status: 404,
    message: 'Tokio puslapio nėra. Patikrinkite adresą arba grįžkite į pradžią.',
  });
});

// 500 – netikėta klaida. Naudotojui nerodome techninių detalių, tik registruojame serveryje.
app.use((err, req, res, next) => {
  // Neteisingas arba pasibaigęs CSRF žetonas (pvz., forma atidaryta seniai)
  if (err.code === 'EBADCSRFTOKEN') {
    return res.status(403).render('pages/error', {
      title: 'Forma nebegalioja',
      status: 403,
      message: 'Saugumo žetonas nebegalioja. Grįžkite atgal, atnaujinkite puslapį ir bandykite dar kartą.',
    });
  }
  console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`, err);
  if (res.headersSent) return next(err);
  res.status(500).render('pages/error', {
    title: 'Serverio klaida',
    status: 500,
    message: 'Įvyko netikėta klaida. Bandykite dar kartą vėliau.',
  });
});

// Serveris paleidžiamas tik tiesiogiai vykdant šį failą (npm start).
// Testai importuoja `app` ir patys paleidžia jį laisvame prievade.
if (require.main === module) {
  app.listen(config.port, () => {
    console.log(`Serveris veikia: http://localhost:${config.port}`);
  });
}

module.exports = app;

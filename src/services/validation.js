// Serverio pusės įvesties tikrinimas. Grąžina { values, errors }:
// values – išvalytos reikšmės, errors – klaidos pagal lauko pavadinimą (tuščias objektas = viskas gerai).

const USERNAME_RE = /^[A-Za-z0-9_-]{3,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// bcrypt naudoja tik pirmus 72 baitus, todėl ilgesnių slaptažodžių neleidžiame.
const PASSWORD_MIN = 8;
const PASSWORD_MAX_BYTES = 72;

const str = (v) => (typeof v === 'string' ? v : '');

function validateRegistration(body) {
  const values = {
    username: str(body.username).trim(),
    email: str(body.email).trim().toLowerCase(),
  };
  const password = str(body.password);
  const passwordConfirm = str(body.password_confirm);
  const errors = {};

  if (!values.username) {
    errors.username = 'Įveskite naudotojo vardą.';
  } else if (!USERNAME_RE.test(values.username)) {
    errors.username = 'Netinkamas naudotojo vardas – žr. reikalavimus po lauku.';
  }

  if (!values.email) {
    errors.email = 'Įveskite el. pašto adresą.';
  } else if (values.email.length > 254 || !EMAIL_RE.test(values.email)) {
    errors.email = 'Neteisingas el. pašto formatas, pvz.: vardas@pastas.lt';
  }

  if (password.length < PASSWORD_MIN) {
    errors.password = `Slaptažodis turi būti bent ${PASSWORD_MIN} simbolių.`;
  } else if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES) {
    errors.password = 'Slaptažodis per ilgas (daugiausia 72 baitai).';
  } else if (!/[A-Za-zĄČĘĖĮŠŲŪŽąčęėįšųūž]/.test(password) || !/\d/.test(password)) {
    errors.password = 'Slaptažodyje turi būti bent viena raidė ir vienas skaičius.';
  }

  if (!errors.password && password !== passwordConfirm) {
    errors.password_confirm = 'Slaptažodžiai nesutampa.';
  }

  return { values, password, errors };
}

function validateLogin(body) {
  const values = { login: str(body.login).trim() };
  const password = str(body.password);
  const errors = {};
  if (!values.login) errors.login = 'Įveskite naudotojo vardą arba el. paštą.';
  if (!password) errors.password = 'Įveskite slaptažodį.';
  return { values, password, errors };
}

// Profilio redagavimas: el. paštas ir (nebūtinas) tikslumo tikslas
function validateProfile(body) {
  const values = {
    email: str(body.email).trim().toLowerCase(),
    target_accuracy: str(body.target_accuracy).trim().replace(',', '.'),
  };
  const errors = {};

  if (!values.email) {
    errors.email = 'Įveskite el. pašto adresą.';
  } else if (values.email.length > 254 || !EMAIL_RE.test(values.email)) {
    errors.email = 'Neteisingas el. pašto formatas, pvz.: vardas@pastas.lt';
  }

  let target = null;
  if (values.target_accuracy !== '') {
    target = Number(values.target_accuracy);
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(values.target_accuracy) || target < 50 || target > 100) {
      errors.target_accuracy = 'Tikslas: skaičius nuo 50 iki 100 (iki 2 skaičių po kablelio) arba tuščia.';
      target = null;
    }
  }

  return { values, errors, data: { email: values.email, target_accuracy: target } };
}

module.exports = { validateRegistration, validateLogin, validateProfile, PASSWORD_MIN };

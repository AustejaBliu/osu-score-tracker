const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateRegistration, validateLogin } = require('../src/services/validation');

const valid = {
  username: 'test_user', email: 'Test@Example.com', password: 'slaptas123', password_confirm: 'slaptas123',
};

test('registracija: teisingi duomenys be klaidų, el. paštas sumažinamas', () => {
  const { values, errors } = validateRegistration(valid);
  assert.deepEqual(errors, {});
  assert.equal(values.email, 'test@example.com');
});

test('registracija: tušti laukai', () => {
  const { errors } = validateRegistration({});
  assert.ok(errors.username && errors.email && errors.password);
});

test('registracija: netinkamas vardas ir el. paštas', () => {
  const { errors } = validateRegistration({ ...valid, username: 'ab', email: 'ne-pastas' });
  assert.ok(errors.username);
  assert.ok(errors.email);
});

test('registracija: lietuviškos raidės varde neleidžiamos', () => {
  assert.ok(validateRegistration({ ...valid, username: 'Austėja' }).errors.username);
});

test('registracija: silpnas ir per ilgas slaptažodis', () => {
  assert.ok(validateRegistration({ ...valid, password: 'trumpas', password_confirm: 'trumpas' }).errors.password);
  assert.ok(validateRegistration({ ...valid, password: 'tiktaisraides', password_confirm: 'tiktaisraides' }).errors.password);
  const long = 'a1'.repeat(40); // 80 baitų
  assert.ok(validateRegistration({ ...valid, password: long, password_confirm: long }).errors.password);
});

test('registracija: nesutampantys slaptažodžiai', () => {
  assert.ok(validateRegistration({ ...valid, password_confirm: 'kitas1234' }).errors.password_confirm);
});

test('registracija: ne tekstinės reikšmės (pvz., masyvas) nesulaužo validacijos', () => {
  const { errors } = validateRegistration({ username: ['a', 'b'], email: { x: 1 } });
  assert.ok(errors.username && errors.email);
});

test('prisijungimas: privalomi laukai', () => {
  assert.equal(Object.keys(validateLogin({}).errors).length, 2);
  assert.deepEqual(validateLogin({ login: ' admin ', password: 'x' }).errors, {});
});

// Integraciniai testai: paleidžiamas tikras serveris su laikina duomenų baze
// (pradiniai duomenys iš database/seed.js) ir siunčiamos HTTP užklausos kaip iš naršyklės.
// Testų ID (T01–T30) atitinka docs/testu-matrica.md. Paleidimas: npm test
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, Client, makePng } = require('./helpers/testServer');

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.stop(); });

const PNG = makePng();
const client = () => new Client(srv.base);
const db = () => srv.db();
const count = (text, re) => (text.match(re) || []).length;
const yesterday = new Date(Date.now() - 864e5).toLocaleDateString('sv-SE');

// DISCO PRINCE [Normal]: 194 objektai, max combo 314
const validScore = { beatmap_id: 1, score: 1500000, n300: 190, n100: 4, n50: 0, nmiss: 0, combo: 314, played_at: yesterday };

async function loggedIn(username, password = 'Player123!') {
  const c = client();
  await c.login(username, password);
  return c;
}

// ===== Registracija, prisijungimas, sesija =====

test('T01 Registracija su teisingais duomenimis', async () => {
  const c = client();
  await c.get('/registracija');
  const r = await c.post('/registracija', {
    username: 'naujas_zaidejas', email: 'naujas@test.lt', password: 'slaptas123', password_confirm: 'slaptas123',
  });
  assert.equal(r.status, 302);
  const user = db().prepare("SELECT role, password_hash FROM users WHERE username = 'naujas_zaidejas'").get();
  assert.equal(user.role, 'player');
  assert.match(user.password_hash, /^\$2[aby]\$12\$/); // bcrypt, 12 raundų
  assert.equal((await c.get('/profilis')).status, 200);
});

test('T02 XSS naudotojo varde atmetamas ir užkoduojamas', async () => {
  const c = client();
  await c.get('/registracija');
  const r = await c.post('/registracija', {
    username: '<script>alert(1)</script>', email: 'x@test.lt', password: 'slaptas123', password_confirm: 'slaptas123',
  });
  assert.equal(r.status, 422);
  assert.ok(!r.text.includes('<script>alert(1)</script>'));
  assert.ok(r.text.includes('&lt;script&gt;'));
});

test('T03 Prisijungus sukuriama nauja sesija', async () => {
  const c = client();
  await c.get('/prisijungti');
  const oldSid = c.cookies.get('sid');
  const r = await c.post('/prisijungti', { login: 'admin', password: 'Admin123!' });
  assert.equal(r.status, 302);
  assert.notEqual(c.cookies.get('sid'), oldSid); // apsauga nuo session fixation
});

test('T04 Neteisingas slaptažodis', async () => {
  const c = client();
  await c.get('/prisijungti');
  const r = await c.post('/prisijungti', { login: 'admin', password: 'blogas' });
  assert.equal(r.status, 401);
  assert.match(r.text, /Neteisingas naudotojo vardas/);
});

test('T05 Svetimo rezultato peržiūrėti negalima', async () => {
  const c = await loggedIn('demo_player'); // rezultatas 10 priklauso aim_enjoyer
  assert.equal((await c.get('/rezultatai/10')).status, 403);
  assert.equal((await client().get('/rezultatai/10')).status, 302); // svečias → prisijungimas
});

test('T06 Atsijungimas', async () => {
  const c = await loggedIn('demo_player');
  const r = await c.post('/atsijungti');
  assert.equal(r.status, 302);
  assert.equal((await c.get('/profilis')).location, '/prisijungti');
});

// ===== Saugumas =====

test('T07 Forma be CSRF žetono atmetama', async () => {
  const c = await loggedIn('demo_player');
  const target = () => db().prepare("SELECT target_accuracy AS t FROM users WHERE username = 'demo_player'").get().t;
  const before = target();
  const r = await c.post('/profilis', { target_accuracy: '55' }, { csrf: false });
  assert.equal(r.status, 403);
  assert.equal(target(), before);
});

test('T08 SQL injekcija paieškoje neveikia', async () => {
  const r = await client().get('/beatmaps?q=' + encodeURIComponent("' OR 1=1 --"));
  assert.equal(r.status, 200);
  assert.equal(count(r.text, /class="card"/g), 0);
});

test('T09 HTTP saugumo antraštės', async () => {
  const r = await client().get('/');
  assert.ok(r.headers.get('content-security-policy'));
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(r.headers.get('x-powered-by'), null);
});

// ===== Prieigos teisės =====

test('T10 Svečias nukreipiamas į prisijungimą', async () => {
  const c = client();
  for (const url of ['/mano-rezultatai', '/rezultatai/naujas', '/profilis', '/admin']) {
    assert.equal((await c.get(url)).location, '/prisijungti', url);
  }
});

test('T11 Žaidėjas negali atidaryti administravimo', async () => {
  const c = await loggedIn('demo_player');
  assert.equal((await c.get('/admin/beatmaps')).status, 403);
  const r = await c.post('/admin/beatmaps', { osu_set_id: '1234', title: 'X', artist: 'Y', mapper: 'Z', bpm: '100', length: '1:00', status: 'ranked' });
  assert.equal(r.status, 403);
});

test('T12 Svetimo rezultato redaguoti negalima', async () => {
  const c = await loggedIn('demo_player'); // rezultatas 10 priklauso aim_enjoyer
  assert.equal((await c.get('/rezultatai/10/redaguoti')).status, 403);
  const before = db().prepare('SELECT score FROM scores WHERE id = 10').get().score;
  const r = await c.postMultipart('/rezultatai/10', { ...validScore, score: 1 });
  assert.equal(r.status, 403);
  assert.equal(db().prepare('SELECT score FROM scores WHERE id = 10').get().score, before);
});

test('T13 Svetimo rezultato ištrinti negalima', async () => {
  const c = await loggedIn('demo_player');
  assert.equal((await c.post('/rezultatai/10/trinti')).status, 403);
  assert.ok(db().prepare('SELECT 1 FROM scores WHERE id = 10').get());
});

// ===== Rezultatų CRUD ir failai =====

let newId;

test('T14 Sukurti rezultatą su ekrano nuotrauka', async () => {
  const c = await loggedIn('demo_player');
  await c.get('/rezultatai/naujas');
  const r = await c.postMultipart('/rezultatai', validScore, { buffer: PNG, filename: '../../evil.png', type: 'image/png' });
  assert.equal(r.status, 302);
  newId = Number(r.location.split('/').pop());
  const row = db().prepare('SELECT accuracy, grade, screenshot_path FROM scores WHERE id = ?').get(newId);
  assert.equal(row.accuracy, 98.63);
  assert.equal(row.grade, 'S');
  assert.match(row.screenshot_path, /^[0-9a-f-]{36}\.png$/); // atsitiktinis vardas, ne „evil.png“
});

test('T15 Peržiūrėti rezultatą ir jo nuotrauką', async () => {
  const c = await loggedIn('demo_player');
  const page = await c.get(`/rezultatai/${newId}`);
  assert.equal(page.status, 200);
  assert.match(page.text, /Kaip apskaičiuota/);
  const img = await fetch(`${srv.base}/rezultatai/${newId}/nuotrauka`, { headers: { Cookie: c.cookieHeader() } });
  assert.equal(img.headers.get('content-type'), 'image/png');
  assert.ok(Buffer.from(await img.arrayBuffer()).equals(PNG));
});

test('T16 Redaguojant tikslumas ir rangas perskaičiuojami', async () => {
  const c = await loggedIn('demo_player');
  await c.get(`/rezultatai/${newId}/redaguoti`);
  const r = await c.postMultipart(`/rezultatai/${newId}`, { ...validScore, n300: 194, n100: 0 });
  assert.equal(r.status, 302);
  const row = db().prepare('SELECT accuracy, grade FROM scores WHERE id = ?').get(newId);
  assert.equal(row.accuracy, 100);
  assert.equal(row.grade, 'SS');
});

test('T17 Ištrinti rezultatą su patvirtinimu (kartu ir failą)', async () => {
  const c = await loggedIn('demo_player');
  const confirm = await c.get(`/rezultatai/${newId}/trinti`);
  assert.match(confirm.text, /atšaukti nebus galima/);
  const r = await c.post(`/rezultatai/${newId}/trinti`);
  assert.equal(r.location, '/mano-rezultatai');
  assert.equal((await c.get(`/rezultatai/${newId}`)).status, 404);
  assert.deepEqual(srv.uploadedFiles(), []);
});

async function submitScore(data, file = null) {
  const c = await loggedIn('demo_player');
  await c.get('/rezultatai/naujas');
  return c.postMultipart('/rezultatai', data, file);
}

test('T18 Paspaudimų suma turi sutapti su objektų skaičiumi', async () => {
  const r = await submitScore({ ...validScore, n300: 100 });
  assert.equal(r.status, 422);
  assert.match(r.text, /turi būti lygu 194/);
});

test('T19 Netinkama data atmetama', async () => {
  const tomorrow = new Date(Date.now() + 2 * 864e5).toLocaleDateString('sv-SE');
  for (const d of [tomorrow, '2026-02-30', '2005-01-01']) {
    assert.equal((await submitScore({ ...validScore, played_at: d })).status, 422, d);
  }
});

test('T20 Tekstinis failas su .png plėtiniu atmetamas', async () => {
  const fake = { buffer: Buffer.from('<script>alert(1)</script>'), filename: 'fake.png', type: 'image/png' };
  const r = await submitScore(validScore, fake);
  assert.equal(r.status, 422);
  assert.match(r.text, /Leidžiami tik PNG ir JPG/);
  assert.deepEqual(srv.uploadedFiles(), []);
});

test('T21 Per didelis failas atmetamas', async () => {
  const big = Buffer.alloc(3 * 1024 * 1024);
  big[0] = 0xff; big[1] = 0xd8; big[2] = 0xff; // JPG pradžia
  const r = await submitScore(validScore, { buffer: big, filename: 'big.jpg', type: 'image/jpeg' });
  assert.equal(r.status, 422);
  assert.match(r.text, /daugiausia 2 MB/);
});

// ===== Paieška =====

test('T22 Beatmap\'ų paieška pagal pavadinimą', async () => {
  const r = await client().get('/beatmaps?q=zenith');
  assert.equal(count(r.text, /class="card"/g), 1);
  assert.match(r.text, /Blue Zenith/);
});

test('T23 Rezultatų paieška per tris lenteles', async () => {
  const c = await loggedIn('demo_player');
  const r = await c.get('/mano-rezultatai?q=clover&min_accuracy=95&min_stars=3');
  const expected = db().prepare(`
    SELECT COUNT(*) AS c FROM scores s
    JOIN beatmaps b ON b.id = s.beatmap_id JOIN beatmapsets bs ON bs.id = b.set_id
    WHERE s.user_id = 2 AND bs.title LIKE '%clover%' AND s.accuracy >= 95 AND b.star_rating >= 3`).get().c;
  assert.equal(count(r.text, /class="row-actions"/g), expected);
});

test('T24 Asinchroninė paieška grąžina JSON', async () => {
  const res = await fetch(srv.base + '/api/beatmaps/search?q=freedom');
  const json = await res.json();
  assert.equal(json.results.length, 2);
  assert.ok(json.results[0].objectCount > 0);
});

// ===== Skaičiavimai, ataskaita, slapukas =====

test('T25 Vidutinis tikslumas sutampa su DB', async () => {
  const c = await loggedIn('demo_player');
  const r = await c.get('/mano-rezultatai');
  const shown = /stat-value">([\d.]+) %<\/span>\s*<span class="stat-label">vidutinis tikslumas/.exec(r.text)[1];
  const avg = db().prepare('SELECT ROUND(AVG(accuracy), 2) AS a FROM scores WHERE user_id = 2').get().a;
  assert.equal(Number(shown), avg);
});

test('T26 Progresas link tikslo', async () => {
  const c = await loggedIn('aim_enjoyer'); // tikslas 97.5 %
  const r = await c.get('/profilis');
  const avg = db().prepare(`SELECT ROUND(AVG(accuracy), 2) AS a FROM
    (SELECT accuracy FROM scores WHERE user_id = 3 ORDER BY played_at DESC, id DESC LIMIT 10)`).get().a;
  const percent = Math.min(100, Math.round((avg / 97.5) * 1000) / 10);
  assert.match(r.text, new RegExp(`value="${percent}"`));
});

test('T27 Spausdinama ataskaita', async () => {
  const c = await loggedIn('demo_player');
  const r = await c.get('/profilis/ataskaita');
  assert.equal(r.status, 200);
  for (const heading of ['Bendra statistika', 'Progresas link tikslo', 'Geriausi rezultatai']) {
    assert.ok(r.text.includes(heading), heading);
  }
});

test('T28 Temos pasirinkimas išsaugomas slapuke', async () => {
  const c = client();
  await c.get('/');
  const r = await c.post('/tema', { theme: 'dark', back: '/' });
  assert.equal(r.status, 302);
  assert.equal(c.cookies.get('theme'), 'dark');
  assert.match((await c.get('/')).text, /data-theme="dark"/);
});

// ===== Administravimas =====

test('T29 Administratorius prideda dainą ir sudėtingumą', async () => {
  const c = await loggedIn('admin', 'Admin123!');
  await c.get('/admin/beatmaps/naujas');
  const r = await c.post('/admin/beatmaps', {
    osu_set_id: '777777', title: 'Testinė daina', artist: 'Testas', mapper: 'Maperis', bpm: '150', length: '2:30', status: 'ranked',
  });
  assert.equal(r.status, 302);
  const setId = r.location.split('/').pop();
  const d = await c.post(`/admin/beatmaps/${setId}/sudetingumai`, {
    osu_beatmap_id: '888888', difficulty_name: 'Insane', star_rating: '5.2', max_combo: '600', object_count: '400',
  });
  assert.equal(d.status, 302);
  assert.equal(count((await client().get('/beatmaps?q=testin')).text, /class="card"/g), 1);
});

test('T30 Dainos su rezultatais ištrinti negalima', async () => {
  const c = await loggedIn('admin', 'Admin123!');
  await c.get('/admin/beatmaps/1/trinti');
  await c.post('/admin/beatmaps/1/trinti');
  assert.ok(db().prepare('SELECT 1 FROM beatmapsets WHERE id = 1').get());
});

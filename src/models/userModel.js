// Duomenų prieiga: naudotojai.
const db = require('../db').get();

// Viešiems duomenims niekada negrąžiname password_hash.
const PUBLIC_COLUMNS = 'id, username, email, role, target_accuracy, created_at';

const findByIdStmt = db.prepare(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = ?`);
const findForLoginStmt = db.prepare(`
  SELECT id, username, password_hash FROM users
  WHERE username = ? OR email = ?`); // COLLATE NOCASE schemoje – nesvarbu didžiosios/mažosios raidės
const usernameExistsStmt = db.prepare('SELECT 1 FROM users WHERE username = ?');
const emailExistsStmt = db.prepare('SELECT 1 FROM users WHERE email = ?');
const insertStmt = db.prepare(`
  INSERT INTO users (username, email, password_hash, role)
  VALUES (?, ?, ?, 'player')`); // registruojantis rolė visada 'player'

const emailTakenByOtherStmt = db.prepare('SELECT 1 FROM users WHERE email = ? AND id <> ?');
const updateProfileStmt = db.prepare('UPDATE users SET email = ?, target_accuracy = ? WHERE id = ?');

// Administratoriui: žaidėjų sąrašas su rezultatų skaičiumi
const listWithCountsStmt = db.prepare(`
  SELECT u.id, u.username, u.email, u.role, u.created_at,
         COUNT(s.id) AS score_count, MAX(s.played_at) AS last_played
  FROM users u LEFT JOIN scores s ON s.user_id = u.id
  GROUP BY u.id
  ORDER BY u.role, u.username COLLATE NOCASE`);
const screenshotsOfUserStmt = db.prepare(
  'SELECT screenshot_path FROM scores WHERE user_id = ? AND screenshot_path IS NOT NULL');
const deleteStmt = db.prepare('DELETE FROM users WHERE id = ?');

module.exports = {
  emailTakenByOther: (email, id) => Boolean(emailTakenByOtherStmt.get(email, id)),
  updateProfile: (id, { email, target_accuracy }) => updateProfileStmt.run(email, target_accuracy, id),
  listWithCounts: () => listWithCountsStmt.all(),
  screenshotsOf: (id) => screenshotsOfUserStmt.all(id).map((r) => r.screenshot_path),
  remove: (id) => deleteStmt.run(id), // rezultatai ištrinami kartu (ON DELETE CASCADE)
  findById: (id) => findByIdStmt.get(id),
  findForLogin: (login) => findForLoginStmt.get(login, login),
  usernameExists: (username) => Boolean(usernameExistsStmt.get(username)),
  emailExists: (email) => Boolean(emailExistsStmt.get(email)),
  create: ({ username, email, passwordHash }) =>
    Number(insertStmt.run(username, email, passwordHash).lastInsertRowid),
};

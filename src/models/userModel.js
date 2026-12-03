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

module.exports = {
  emailTakenByOther: (email, id) => Boolean(emailTakenByOtherStmt.get(email, id)),
  updateProfile: (id, { email, target_accuracy }) => updateProfileStmt.run(email, target_accuracy, id),
  findById: (id) => findByIdStmt.get(id),
  findForLogin: (login) => findForLoginStmt.get(login, login),
  usernameExists: (username) => Boolean(usernameExistsStmt.get(username)),
  emailExists: (email) => Boolean(emailExistsStmt.get(email)),
  create: ({ username, email, passwordHash }) =>
    Number(insertStmt.run(username, email, passwordHash).lastInsertRowid),
};

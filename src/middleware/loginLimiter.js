// Paprasta apsauga nuo slaptažodžių spėliojimo: po 5 nesėkmingų bandymų
// iš to paties IP tam pačiam vardui – 15 min. pertrauka. Saugoma atmintyje (išsivalo perkrovus serverį).
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const attempts = new Map(); // raktas -> { count, firstAt }

const keyFor = (req, login) => `${req.ip}|${String(login).toLowerCase()}`;

function isBlocked(req, login) {
  const entry = attempts.get(keyFor(req, login));
  if (!entry) return false;
  if (Date.now() - entry.firstAt > WINDOW_MS) {
    attempts.delete(keyFor(req, login));
    return false;
  }
  return entry.count >= MAX_ATTEMPTS;
}

function recordFailure(req, login) {
  const key = keyFor(req, login);
  const entry = attempts.get(key);
  if (!entry || Date.now() - entry.firstAt > WINDOW_MS) {
    attempts.set(key, { count: 1, firstAt: Date.now() });
  } else {
    entry.count += 1;
  }
}

function reset(req, login) {
  attempts.delete(keyFor(req, login));
}

module.exports = { isBlocked, recordFailure, reset };

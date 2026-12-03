// Duomenų prieiga: rezultatai (scores).
const db = require('../db').get();
const { likePattern } = require('./sqlHelpers');

const DETAIL_SELECT = `
  SELECT s.*, u.username,
         b.difficulty_name, b.star_rating, b.object_count, b.max_combo AS beatmap_max_combo,
         bs.id AS set_id, bs.title, bs.artist
  FROM scores s
  JOIN users u        ON u.id = s.user_id
  JOIN beatmaps b     ON b.id = s.beatmap_id
  JOIN beatmapsets bs ON bs.id = b.set_id`;

const byIdStmt = db.prepare(`${DETAIL_SELECT} WHERE s.id = ?`);

// Paieška per tris lenteles: pavadinimas/atlikėjas (beatmapsets), žvaigždės (beatmaps),
// rangas ir tikslumas (scores). Ta pati WHERE dalis naudojama sąrašui ir suvestinei.
function buildUserWhere(userId, { q, grade, minAccuracy, minStars }) {
  const where = ['s.user_id = $userId'];
  const params = { userId };
  if (q) {
    where.push(`(bs.title LIKE $q ESCAPE '\\' OR bs.artist LIKE $q ESCAPE '\\' OR b.difficulty_name LIKE $q ESCAPE '\\')`);
    params.q = likePattern(q);
  }
  if (grade) { where.push('s.grade = $grade'); params.grade = grade; }
  if (minAccuracy != null) { where.push('s.accuracy >= $minAccuracy'); params.minAccuracy = minAccuracy; }
  if (minStars != null) { where.push('b.star_rating >= $minStars'); params.minStars = minStars; }
  return { sql: 'WHERE ' + where.join(' AND '), params };
}

function listByUser(userId, filters) {
  const { sql, params } = buildUserWhere(userId, filters);
  return db.prepare(`${DETAIL_SELECT} ${sql} ORDER BY s.played_at DESC, s.id DESC`).all(params);
}

// Suvestinė apskaičiuojama duomenų bazėje (agregavimo funkcijos), o ne JavaScript'e.
function summaryByUser(userId, filters) {
  const { sql, params } = buildUserWhere(userId, filters);
  return db.prepare(`
    SELECT COUNT(*)                                   AS count,
           ROUND(AVG(s.accuracy), 2)                  AS avg_accuracy,
           MAX(s.score)                               AS best_score,
           MAX(b.star_rating)                         AS hardest_stars,
           SUM(CASE WHEN s.grade IN ('SS', 'S') THEN 1 ELSE 0 END) AS s_count
    FROM scores s
    JOIN beatmaps b     ON b.id = s.beatmap_id
    JOIN beatmapsets bs ON bs.id = b.set_id
    ${sql}`).get(params);
}

const insertStmt = db.prepare(`
  INSERT INTO scores (user_id, beatmap_id, score, n300, n100, n50, nmiss, combo, accuracy, grade, played_at, screenshot_path)
  VALUES ($user_id, $beatmap_id, $score, $n300, $n100, $n50, $nmiss, $combo, $accuracy, $grade, $played_at, $screenshot_path)`);

const updateStmt = db.prepare(`
  UPDATE scores SET
    beatmap_id = $beatmap_id, score = $score, n300 = $n300, n100 = $n100, n50 = $n50, nmiss = $nmiss,
    combo = $combo, accuracy = $accuracy, grade = $grade, played_at = $played_at,
    screenshot_path = $screenshot_path, updated_at = datetime('now')
  WHERE id = $id`);

const deleteStmt = db.prepare('DELETE FROM scores WHERE id = ?');

module.exports = {
  getById: (id) => byIdStmt.get(id),
  listByUser,
  summaryByUser,
  create: (data) => Number(insertStmt.run(data).lastInsertRowid),
  update: (id, data) => updateStmt.run({ ...data, id }),
  remove: (id) => deleteStmt.run(id),
};

// ===== Profilio ir ataskaitos statistika (viskas skaičiuojama SQL užklausomis) =====

const gradeDistributionStmt = db.prepare(`
  SELECT grade, COUNT(*) AS count FROM scores WHERE user_id = ? GROUP BY grade`);

// Paskutinių N rezultatų vidutinis tikslumas – rodo dabartinę formą
const recentAccuracyStmt = db.prepare(`
  SELECT ROUND(AVG(accuracy), 2) AS avg_accuracy, COUNT(*) AS count FROM (
    SELECT accuracy FROM scores WHERE user_id = ? ORDER BY played_at DESC, id DESC LIMIT ?
  )`);

const countAtLeastStmt = db.prepare(`
  SELECT COUNT(*) AS count FROM scores WHERE user_id = ? AND accuracy >= ?`);

// Asmeninis rekordas: geriausias (daugiausia taškų) rezultatas kiekviename sudėtingume
const personalBestsStmt = db.prepare(`
  SELECT * FROM (
    SELECT s.id, s.score, s.accuracy, s.grade, s.combo, s.played_at,
           b.difficulty_name, b.star_rating, b.max_combo AS beatmap_max_combo,
           bs.id AS set_id, bs.title, bs.artist,
           ROW_NUMBER() OVER (PARTITION BY s.beatmap_id ORDER BY s.score DESC, s.accuracy DESC) AS rn,
           COUNT(*) OVER (PARTITION BY s.beatmap_id) AS attempts
    FROM scores s
    JOIN beatmaps b     ON b.id = s.beatmap_id
    JOIN beatmapsets bs ON bs.id = b.set_id
    WHERE s.user_id = ?
  ) WHERE rn = 1
  ORDER BY star_rating DESC
  LIMIT ?`);

// Tikslumo vidurkis pagal mėnesius – progreso kreivė
const monthlyStmt = db.prepare(`
  SELECT strftime('%Y-%m', played_at) AS month,
         COUNT(*) AS count,
         ROUND(AVG(accuracy), 2) AS avg_accuracy,
         ROUND(MAX(b.star_rating), 2) AS hardest_stars
  FROM scores s JOIN beatmaps b ON b.id = s.beatmap_id
  WHERE s.user_id = ?
  GROUP BY month
  ORDER BY month`);

Object.assign(module.exports, {
  gradeDistribution: (userId) => {
    const counts = Object.fromEntries(['SS', 'S', 'A', 'B', 'C', 'D'].map((g) => [g, 0]));
    for (const row of gradeDistributionStmt.all(userId)) counts[row.grade] = row.count;
    return counts;
  },
  recentAccuracy: (userId, n = 10) => recentAccuracyStmt.get(userId, n),
  countAtLeast: (userId, accuracy) => countAtLeastStmt.get(userId, accuracy).count,
  personalBests: (userId, limit = 10) => personalBestsStmt.all(userId, limit),
  monthly: (userId) => monthlyStmt.all(userId),
});

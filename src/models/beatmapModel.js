// Duomenų prieiga: beatmapset'ai (dainos) ir beatmap'ai (sudėtingumai).
const db = require('../db').get();
const { likePattern } = require('./sqlHelpers');

// Paieška per dvi lenteles: pavadinimas/atlikėjas (beatmapsets) + žvaigždės ir statusas.
// Grąžina dainas su tik tais sudėtingumais, kurie atitinka filtrą.
function searchSets({ q, minStars, maxStars, status }) {
  const where = [];
  const params = {};
  if (q) {
    where.push(`(bs.title LIKE $q ESCAPE '\\' OR bs.artist LIKE $q ESCAPE '\\' OR bs.mapper LIKE $q ESCAPE '\\')`);
    params.q = likePattern(q);
  }
  if (minStars != null) { where.push('b.star_rating >= $minStars'); params.minStars = minStars; }
  if (maxStars != null) { where.push('b.star_rating <= $maxStars'); params.maxStars = maxStars; }
  if (status) { where.push('bs.status = $status'); params.status = status; }

  const rows = db.prepare(`
    SELECT bs.id AS set_id, bs.osu_set_id, bs.title, bs.artist, bs.mapper, bs.bpm, bs.length_sec, bs.status,
           b.id, b.difficulty_name, b.star_rating,
           (SELECT COUNT(*) FROM scores s WHERE s.beatmap_id = b.id) AS score_count
    FROM beatmapsets bs
    JOIN beatmaps b ON b.set_id = bs.id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY bs.artist COLLATE NOCASE, bs.title COLLATE NOCASE, b.star_rating
  `).all(params);

  // Sugrupuojame eilutes į dainas su sudėtingumų sąrašu
  const sets = new Map();
  for (const r of rows) {
    if (!sets.has(r.set_id)) {
      sets.set(r.set_id, {
        id: r.set_id, osu_set_id: r.osu_set_id, title: r.title, artist: r.artist, mapper: r.mapper,
        bpm: r.bpm, length_sec: r.length_sec, status: r.status, beatmaps: [],
      });
    }
    sets.get(r.set_id).beatmaps.push({
      id: r.id, difficulty_name: r.difficulty_name, star_rating: r.star_rating, score_count: r.score_count,
    });
  }
  return [...sets.values()];
}

const setByIdStmt = db.prepare('SELECT * FROM beatmapsets WHERE id = ?');
const beatmapsOfSetStmt = db.prepare(`
  SELECT b.*, (SELECT COUNT(*) FROM scores s WHERE s.beatmap_id = b.id) AS score_count
  FROM beatmaps b WHERE b.set_id = ? ORDER BY b.star_rating`);

function getSetWithBeatmaps(id) {
  const set = setByIdStmt.get(id);
  if (!set) return null;
  return { ...set, beatmaps: beatmapsOfSetStmt.all(id) };
}

const beatmapByIdStmt = db.prepare(`
  SELECT b.*, bs.title, bs.artist, bs.osu_set_id
  FROM beatmaps b JOIN beatmapsets bs ON bs.id = b.set_id
  WHERE b.id = ?`);

// Lyderių lentelė: geriausias kiekvieno žaidėjo rezultatas tame sudėtingume.
const leaderboardStmt = db.prepare(`
  SELECT * FROM (
    SELECT s.id, s.score, s.accuracy, s.grade, s.combo, s.nmiss, s.played_at, u.username,
           ROW_NUMBER() OVER (PARTITION BY s.user_id ORDER BY s.score DESC, s.accuracy DESC, s.id) AS rn
    FROM scores s JOIN users u ON u.id = s.user_id
    WHERE s.beatmap_id = ?
  ) WHERE rn = 1
  ORDER BY score DESC, accuracy DESC
  LIMIT ?`);

// Asinchroninei paieškai rezultato formoje (grąžinama JSON).
const pickerSearchStmt = db.prepare(`
  SELECT b.id, b.difficulty_name, b.star_rating, b.object_count, b.max_combo, bs.title, bs.artist
  FROM beatmaps b JOIN beatmapsets bs ON bs.id = b.set_id
  WHERE bs.title LIKE $q ESCAPE '\\' OR bs.artist LIKE $q ESCAPE '\\' OR b.difficulty_name LIKE $q ESCAPE '\\'
  ORDER BY bs.artist COLLATE NOCASE, bs.title COLLATE NOCASE, b.star_rating
  LIMIT 20`);

// Visi beatmap'ai pasirinkimo sąrašui (veikia ir be JavaScript).
const allForSelectStmt = db.prepare(`
  SELECT b.id, b.difficulty_name, b.star_rating, b.object_count, b.max_combo, bs.title, bs.artist
  FROM beatmaps b JOIN beatmapsets bs ON bs.id = b.set_id
  ORDER BY bs.artist COLLATE NOCASE, bs.title COLLATE NOCASE, b.star_rating`);

module.exports = {
  searchSets,
  getSetWithBeatmaps,
  getBeatmapById: (id) => beatmapByIdStmt.get(id),
  getLeaderboard: (beatmapId, limit = 10) => leaderboardStmt.all(beatmapId, limit),
  searchForPicker: (q) => pickerSearchStmt.all({ q: likePattern(q) }),
  listForSelect: () => allForSelectStmt.all(),
};

// ===== Administravimas =====

const adminListStmt = db.prepare(`
  SELECT bs.*, u.username AS created_by_name,
         COUNT(DISTINCT b.id) AS diff_count,
         COUNT(s.id)          AS score_count
  FROM beatmapsets bs
  LEFT JOIN users u    ON u.id = bs.created_by
  LEFT JOIN beatmaps b ON b.set_id = bs.id
  LEFT JOIN scores s   ON s.beatmap_id = b.id
  GROUP BY bs.id
  ORDER BY bs.artist COLLATE NOCASE, bs.title COLLATE NOCASE`);

const setScoreCountStmt = db.prepare(`
  SELECT COUNT(*) AS count FROM scores s JOIN beatmaps b ON b.id = s.beatmap_id WHERE b.set_id = ?`);
const beatmapScoreCountStmt = db.prepare('SELECT COUNT(*) AS count FROM scores WHERE beatmap_id = ?');

const osuSetIdTakenStmt = db.prepare('SELECT 1 FROM beatmapsets WHERE osu_set_id = ? AND id <> ?');
const osuBeatmapIdTakenStmt = db.prepare('SELECT 1 FROM beatmaps WHERE osu_beatmap_id = ? AND id <> ?');
const diffNameTakenStmt = db.prepare(
  'SELECT 1 FROM beatmaps WHERE set_id = ? AND difficulty_name = ? COLLATE NOCASE AND id <> ?');

const insertSetStmt = db.prepare(`
  INSERT INTO beatmapsets (osu_set_id, title, artist, mapper, bpm, length_sec, status, created_by)
  VALUES ($osu_set_id, $title, $artist, $mapper, $bpm, $length_sec, $status, $created_by)`);
const updateSetStmt = db.prepare(`
  UPDATE beatmapsets SET osu_set_id = $osu_set_id, title = $title, artist = $artist, mapper = $mapper,
         bpm = $bpm, length_sec = $length_sec, status = $status
  WHERE id = $id`);
const deleteSetStmt = db.prepare('DELETE FROM beatmapsets WHERE id = ?');

const insertBeatmapStmt = db.prepare(`
  INSERT INTO beatmaps (set_id, osu_beatmap_id, difficulty_name, star_rating, max_combo, object_count)
  VALUES ($set_id, $osu_beatmap_id, $difficulty_name, $star_rating, $max_combo, $object_count)`);
const updateBeatmapStmt = db.prepare(`
  UPDATE beatmaps SET osu_beatmap_id = $osu_beatmap_id, difficulty_name = $difficulty_name,
         star_rating = $star_rating, max_combo = $max_combo, object_count = $object_count
  WHERE id = $id`);
const deleteBeatmapStmt = db.prepare('DELETE FROM beatmaps WHERE id = ?');

Object.assign(module.exports, {
  adminList: () => adminListStmt.all(),
  setScoreCount: (setId) => setScoreCountStmt.get(setId).count,
  beatmapScoreCount: (id) => beatmapScoreCountStmt.get(id).count,
  osuSetIdTaken: (osuId, exceptId = 0) => Boolean(osuSetIdTakenStmt.get(osuId, exceptId)),
  osuBeatmapIdTaken: (osuId, exceptId = 0) => Boolean(osuBeatmapIdTakenStmt.get(osuId, exceptId)),
  diffNameTaken: (setId, name, exceptId = 0) => Boolean(diffNameTakenStmt.get(setId, name, exceptId)),
  createSet: (data) => Number(insertSetStmt.run(data).lastInsertRowid),
  updateSet: (id, data) => updateSetStmt.run({ ...data, id }),
  deleteSet: (id) => deleteSetStmt.run(id), // sudėtingumai ištrinami kartu (CASCADE)
  createBeatmap: (data) => Number(insertBeatmapStmt.run(data).lastInsertRowid),
  updateBeatmap: (id, data) => updateBeatmapStmt.run({ ...data, id }),
  deleteBeatmap: (id) => deleteBeatmapStmt.run(id),
});

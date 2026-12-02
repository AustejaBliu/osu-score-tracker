// Duomenų prieiga: bendra statistika pradžios puslapiui.
const db = require('../db').get();

const overviewStmt = db.prepare(`
  SELECT
    (SELECT COUNT(*) FROM beatmapsets)                    AS beatmapsets,
    (SELECT COUNT(*) FROM beatmaps)                       AS beatmaps,
    (SELECT COUNT(*) FROM scores)                         AS scores,
    (SELECT COUNT(*) FROM users WHERE role = 'player')    AS players
`);

const latestScoresStmt = db.prepare(`
  SELECT s.id, s.accuracy, s.grade, s.played_at,
         u.username,
         b.difficulty_name, b.star_rating,
         bs.id AS set_id, bs.title, bs.artist
  FROM scores s
  JOIN users u        ON u.id = s.user_id
  JOIN beatmaps b     ON b.id = s.beatmap_id
  JOIN beatmapsets bs ON bs.id = b.set_id
  ORDER BY s.played_at DESC, s.id DESC
  LIMIT ?
`);

module.exports = {
  getOverview: () => overviewStmt.get(),
  getLatestScores: (limit = 5) => latestScoresStmt.all(limit),
};

// Pradiniai (demonstraciniai) duomenys.
// Beatmap'ai – tikri osu! ranked/approved beatmap'ai; duomenys paimti iš osu! API (osu.direct veidrodis).
// Objektų skaičius = circles + sliders + spinners.
const bcrypt = require('bcryptjs');
const { calculateAccuracy, calculateGrade } = require('../src/services/scoring');
const { transaction } = require('../src/db');

const USERS = [
  { username: 'admin', email: 'admin@example.com', password: 'Admin123!', role: 'admin', target: null },
  { username: 'demo_player', email: 'player@example.com', password: 'Player123!', role: 'player', target: 95 },
  { username: 'aim_enjoyer', email: 'aim@example.com', password: 'Player123!', role: 'player', target: 97.5 },
];

// [osu_beatmap_id, sudėtingumas, žvaigždės, max combo, circles, sliders, spinners]
const BEATMAPSETS = [
  {
    osu_set_id: 1, artist: 'Kenji Ninuma', title: 'DISCO PRINCE', mapper: 'peppy',
    bpm: 120, length_sec: 142, status: 'ranked',
    beatmaps: [[75, 'Normal', 2.41, 314, 160, 30, 4]],
  },
  {
    osu_set_id: 292301, artist: 'xi', title: 'Blue Zenith', mapper: 'Asphyxia',
    bpm: 200, length_sec: 249, status: 'ranked',
    beatmaps: [
      [680919, 'Easy', 2.12, 694, 96, 199, 2],
      [680920, 'Hard', 3.59, 1328, 250, 455, 3],
      [677872, "toybot's Insane", 4.62, 1503, 309, 502, 2],
      [719594, "RLC's Insane", 5.59, 1645, 682, 380, 3],
      [658127, 'FOUR DIMENSIONS', 7.51, 2402, 1760, 210, 3],
    ],
  },
  {
    osu_set_id: 580151, artist: 'Hanasaka Yui (CV: M.A.O)', title: 'Harumachi Clover', mapper: 'Momochikun',
    bpm: 142, length_sec: 235, status: 'ranked',
    beatmaps: [
      [1256353, "Nely's Normal", 2.21, 694, 140, 247, 1],
      [1249265, "117's Hard", 3.24, 1023, 313, 304, 3],
      [1228359, 'Clover', 4.64, 1086, 567, 252, 1],
    ],
  },
  {
    osu_set_id: 1140226, artist: 'VINXIS', title: 'Sent from my ipod recorder (VINXIS Edit)', mapper: 'wafer',
    bpm: 190, length_sec: 81, status: 'ranked',
    beatmaps: [
      [2383043, 'Normal Klein', 2.63, 299, 113, 88, 2],
      [2393032, "jasontime's Hard Liz", 3.41, 360, 104, 116, 0],
      [2383115, "Osu's Insane Agil", 4.42, 462, 111, 150, 0],
      [2381623, 'Kirito x Asuna', 5.91, 550, 145, 170, 1],
    ],
  },
  {
    osu_set_id: 206750, artist: 'Hige Driver join. SELEN', title: 'Dadadadadadadadadada', mapper: 'spboxer3',
    bpm: 156, length_sec: 102, status: 'ranked',
    beatmaps: [
      [487592, 'BASIC', 1.66, 245, 23, 88, 0],
      [492077, 'MEDIUM', 2.14, 296, 57, 107, 0],
      [490679, 'HARD', 3.29, 508, 134, 161, 0],
      [517432, 'INSANE', 4.83, 722, 256, 206, 0],
      [539909, 'EXTREME', 5.84, 845, 349, 220, 0],
      [487384, 'SPECIAL', 6.54, 869, 318, 238, 0],
    ],
  },
  {
    osu_set_id: 39804, artist: 'xi', title: 'FREEDOM DiVE', mapper: 'Nakagawa-Kanon',
    bpm: 222.22, length_sec: 258, status: 'approved',
    beatmaps: [
      [126645, 'Another', 7.02, 1945, 896, 446, 2],
      [129891, 'FOUR DIMENSIONS', 7.81, 2385, 1646, 335, 2],
    ],
  },
  {
    osu_set_id: 532522, artist: 'SakiZ', title: 'osu!memories', mapper: 'DeRandom Otaku',
    bpm: 180, length_sec: 464, status: 'ranked',
    beatmaps: [[1128411, 'Happy Memories', 7.04, 2742, 1210, 691, 6]],
  },
];

// [naudotojas, osu_beatmap_id, n100, n50, nmiss, combo (null = max), data]
// n300 apskaičiuojamas: objektų skaičius − (n100 + n50 + nmiss)
const SCORES = [
  ['demo_player', 75, 0, 0, 0, null, '2026-10-03'],
  ['demo_player', 680919, 4, 0, 0, null, '2026-10-05'],
  ['demo_player', 680920, 21, 1, 0, null, '2026-10-12'],
  ['demo_player', 680920, 12, 0, 0, null, '2026-11-02'],
  ['demo_player', 1249265, 30, 2, 1, 611, '2026-10-20'],
  ['demo_player', 1228359, 58, 4, 3, 402, '2026-11-08'],
  ['demo_player', 677872, 71, 6, 4, 588, '2026-11-15'],
  ['demo_player', 2393032, 9, 0, 0, null, '2026-11-21'],
  ['demo_player', 2383115, 25, 3, 2, 219, '2026-11-28'],
  ['aim_enjoyer', 1228359, 11, 0, 0, null, '2026-09-30'],
  ['aim_enjoyer', 719594, 34, 1, 0, null, '2026-10-14'],
  ['aim_enjoyer', 2381623, 14, 0, 0, null, '2026-10-22'],
  ['aim_enjoyer', 487384, 30, 1, 2, 512, '2026-11-01'],
  ['aim_enjoyer', 126645, 61, 2, 2, 1104, '2026-11-11'],
  ['aim_enjoyer', 658127, 88, 5, 9, 896, '2026-11-19'],
  ['aim_enjoyer', 129891, 104, 7, 14, 731, '2026-11-26'],
  ['aim_enjoyer', 1128411, 47, 1, 1, 2310, '2026-12-01'],
];

// Demonstracinis taškų skaičius (tikras osu! score priklauso nuo daugelio faktorių).
function demoScore(beatmap, combo, accuracy) {
  const comboRatio = combo / beatmap.max_combo;
  return Math.round(beatmap.max_combo * 300 * comboRatio * (accuracy / 100)
    * (1 + beatmap.star_rating / 4) * (combo / 25));
}

module.exports = function seed(db) {
  const insertUser = db.prepare(`
    INSERT INTO users (username, email, password_hash, role, target_accuracy)
    VALUES (?, ?, ?, ?, ?)`);
  const insertSet = db.prepare(`
    INSERT INTO beatmapsets (osu_set_id, title, artist, mapper, bpm, length_sec, status, created_by)
    VALUES (@osu_set_id, @title, @artist, @mapper, @bpm, @length_sec, @status, @created_by)`);
  const insertBeatmap = db.prepare(`
    INSERT INTO beatmaps (set_id, osu_beatmap_id, difficulty_name, star_rating, max_combo, object_count)
    VALUES (?, ?, ?, ?, ?, ?)`);
  const insertScore = db.prepare(`
    INSERT INTO scores (user_id, beatmap_id, score, n300, n100, n50, nmiss, combo, accuracy, grade, played_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

  transaction(db, () => {
    const userIds = {};
    for (const u of USERS) {
      const hash = bcrypt.hashSync(u.password, 12);
      userIds[u.username] = insertUser.run(u.username, u.email, hash, u.role, u.target).lastInsertRowid;
    }

    const beatmapsByOsuId = {};
    for (const set of BEATMAPSETS) {
      const setId = insertSet.run({
        osu_set_id: set.osu_set_id, title: set.title, artist: set.artist, mapper: set.mapper,
        bpm: set.bpm, length_sec: set.length_sec, status: set.status, created_by: userIds.admin,
      }).lastInsertRowid;
      for (const [osuId, name, stars, maxCombo, circles, sliders, spinners] of set.beatmaps) {
        const objectCount = circles + sliders + spinners;
        const id = insertBeatmap.run(setId, osuId, name, stars, maxCombo, objectCount).lastInsertRowid;
        beatmapsByOsuId[osuId] = { id, star_rating: stars, max_combo: maxCombo, object_count: objectCount };
      }
    }

    for (const [username, osuId, n100, n50, nmiss, comboOrNull, playedAt] of SCORES) {
      const bm = beatmapsByOsuId[osuId];
      const hits = { n300: bm.object_count - n100 - n50 - nmiss, n100, n50, nmiss };
      const combo = comboOrNull ?? bm.max_combo;
      const accuracy = calculateAccuracy(hits);
      insertScore.run(
        userIds[username], bm.id, demoScore(bm, combo, accuracy),
        hits.n300, n100, n50, nmiss, combo, accuracy, calculateGrade(hits), playedAt,
      );
    }
  });

  return {
    users: USERS.length,
    beatmapsets: BEATMAPSETS.length,
    beatmaps: BEATMAPSETS.reduce((n, s) => n + s.beatmaps.length, 0),
    scores: SCORES.length,
  };
};

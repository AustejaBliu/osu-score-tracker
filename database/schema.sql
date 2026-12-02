-- osu! Score Tracker – duomenų bazės schema (SQLite)
-- Ryšiai „vienas su daugeliu“:
--   users 1 ── * scores
--   users 1 ── * beatmapsets (kas pridėjo)
--   beatmapsets 1 ── * beatmaps
--   beatmaps 1 ── * scores

PRAGMA foreign_keys = ON;

CREATE TABLE users (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    username        TEXT    NOT NULL UNIQUE COLLATE NOCASE
                            CHECK (length(username) BETWEEN 3 AND 20),
    email           TEXT    NOT NULL UNIQUE COLLATE NOCASE
                            CHECK (length(email) <= 254 AND email LIKE '%_@_%._%'),
    password_hash   TEXT    NOT NULL,
    role            TEXT    NOT NULL DEFAULT 'player'
                            CHECK (role IN ('player', 'admin')),
    target_accuracy REAL    CHECK (target_accuracy IS NULL OR target_accuracy BETWEEN 0 AND 100),
    created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Daina / beatmap'ų rinkinys (vienas osu! puslapis su keliais sudėtingumais)
CREATE TABLE beatmapsets (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    osu_set_id  INTEGER NOT NULL UNIQUE CHECK (osu_set_id > 0),
    title       TEXT    NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
    artist      TEXT    NOT NULL CHECK (length(artist) BETWEEN 1 AND 200),
    mapper      TEXT    NOT NULL CHECK (length(mapper) BETWEEN 1 AND 50),
    bpm         REAL    NOT NULL CHECK (bpm > 0 AND bpm <= 1000),
    length_sec  INTEGER NOT NULL CHECK (length_sec > 0),
    status      TEXT    NOT NULL CHECK (status IN ('ranked', 'approved', 'loved')),
    created_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Konkretus sudėtingumo lygis (osu! „difficulty“)
CREATE TABLE beatmaps (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    set_id          INTEGER NOT NULL REFERENCES beatmapsets(id) ON DELETE CASCADE,
    osu_beatmap_id  INTEGER NOT NULL UNIQUE CHECK (osu_beatmap_id > 0),
    difficulty_name TEXT    NOT NULL CHECK (length(difficulty_name) BETWEEN 1 AND 80),
    star_rating     REAL    NOT NULL CHECK (star_rating >= 0 AND star_rating <= 20),
    max_combo       INTEGER NOT NULL CHECK (max_combo > 0),
    object_count    INTEGER NOT NULL CHECK (object_count > 0 AND object_count <= max_combo),
    UNIQUE (set_id, difficulty_name)
);

-- Žaidėjo įrašytas bandymas
CREATE TABLE scores (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    beatmap_id      INTEGER NOT NULL REFERENCES beatmaps(id) ON DELETE RESTRICT,
    score           INTEGER NOT NULL CHECK (score BETWEEN 0 AND 10000000000),
    n300            INTEGER NOT NULL CHECK (n300 >= 0),
    n100            INTEGER NOT NULL CHECK (n100 >= 0),
    n50             INTEGER NOT NULL CHECK (n50 >= 0),
    nmiss           INTEGER NOT NULL CHECK (nmiss >= 0),
    combo           INTEGER NOT NULL CHECK (combo >= 0),
    -- accuracy ir grade apskaičiuojami serveryje iš n300/n100/n50/nmiss.
    -- Saugomi sąmoningai (denormalizacija), kad pagal juos būtų galima filtruoti ir rūšiuoti.
    accuracy        REAL    NOT NULL CHECK (accuracy BETWEEN 0 AND 100),
    grade           TEXT    NOT NULL CHECK (grade IN ('SS', 'S', 'A', 'B', 'C', 'D')),
    played_at       TEXT    NOT NULL CHECK (played_at IS date(played_at)), -- IS, nes date() netinkamai datai grąžina NULL
    screenshot_path TEXT,
    created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_beatmaps_set   ON beatmaps(set_id);
CREATE INDEX idx_scores_user    ON scores(user_id);
CREATE INDEX idx_scores_beatmap ON scores(beatmap_id);

-- Rezultatas turi atitikti beatmap'ą: visų paspaudimų suma = objektų skaičius,
-- combo negali viršyti maksimalaus combo.
CREATE TRIGGER scores_check_insert BEFORE INSERT ON scores
BEGIN
    SELECT RAISE(ABORT, 'hit_count_mismatch')
    WHERE NEW.n300 + NEW.n100 + NEW.n50 + NEW.nmiss <>
          (SELECT object_count FROM beatmaps WHERE id = NEW.beatmap_id);
    SELECT RAISE(ABORT, 'combo_too_high')
    WHERE NEW.combo > (SELECT max_combo FROM beatmaps WHERE id = NEW.beatmap_id);
END;

CREATE TRIGGER scores_check_update BEFORE UPDATE ON scores
BEGIN
    SELECT RAISE(ABORT, 'hit_count_mismatch')
    WHERE NEW.n300 + NEW.n100 + NEW.n50 + NEW.nmiss <>
          (SELECT object_count FROM beatmaps WHERE id = NEW.beatmap_id);
    SELECT RAISE(ABORT, 'combo_too_high')
    WHERE NEW.combo > (SELECT max_combo FROM beatmaps WHERE id = NEW.beatmap_id);
END;

-- Jei beatmap'as jau turi rezultatų, jo objektų skaičiaus ir max combo keisti negalima
-- (kitaip esami rezultatai taptų neteisingi).
CREATE TRIGGER beatmaps_lock_counts BEFORE UPDATE OF object_count, max_combo ON beatmaps
WHEN EXISTS (SELECT 1 FROM scores WHERE beatmap_id = OLD.id)
     AND (NEW.object_count <> OLD.object_count OR NEW.max_combo <> OLD.max_combo)
BEGIN
    SELECT RAISE(ABORT, 'beatmap_has_scores');
END;

import { pool } from "../config/db.js";

const migrations = [
  // ─── Users ──────────────────────────────────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS users (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username    VARCHAR(30) UNIQUE NOT NULL,
    email       VARCHAR(255) UNIQUE NOT NULL,
    password    VARCHAR(255) NOT NULL,
    avatar_url  VARCHAR(500),
    elo         INTEGER DEFAULT 1000,
    wins        INTEGER DEFAULT 0,
    losses      INTEGER DEFAULT 0,
    created_at  TIMESTAMPTZ DEFAULT NOW()
  )`,

  // ─── Questions ──────────────────────────────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS questions (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title         VARCHAR(255) NOT NULL,
    slug          VARCHAR(255) UNIQUE NOT NULL,
    difficulty    VARCHAR(10) CHECK (difficulty IN ('easy','medium','hard')) NOT NULL,
    description   TEXT NOT NULL,
    constraints   TEXT,
    examples      JSONB DEFAULT '[]',
    tags          TEXT[] DEFAULT '{}',
    time_limit_ms INTEGER DEFAULT 2000,
    memory_limit  INTEGER DEFAULT 256,
    created_at    TIMESTAMPTZ DEFAULT NOW()
  )`,

  // ─── Test Cases ─────────────────────────────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS test_cases (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    question_id   UUID REFERENCES questions(id) ON DELETE CASCADE,
    input         TEXT NOT NULL,
    expected      TEXT NOT NULL,
    is_hidden     BOOLEAN DEFAULT false,
    order_index   INTEGER DEFAULT 0
  )`,

  // ─── Matches ────────────────────────────────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS matches (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_code     VARCHAR(10) UNIQUE NOT NULL,
    type          VARCHAR(10) CHECK (type IN ('public','private')) NOT NULL,
    status        VARCHAR(20) DEFAULT 'waiting',
    total_rounds  INTEGER DEFAULT 3,
    difficulty    VARCHAR(10) CHECK (difficulty IN ('easy','medium','hard','mixed')),
    host_id       UUID REFERENCES users(id),
    winner_id     UUID REFERENCES users(id),
    current_round INTEGER DEFAULT 0,
    started_at    TIMESTAMPTZ,
    ended_at      TIMESTAMPTZ,
    created_at    TIMESTAMPTZ DEFAULT NOW()
  )`,

  // ─── Match Players ───────────────────────────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS match_players (
    id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    match_id  UUID REFERENCES matches(id) ON DELETE CASCADE,
    user_id   UUID REFERENCES users(id),
    score     INTEGER DEFAULT 0,
    is_ready  BOOLEAN DEFAULT false,
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(match_id, user_id)
  )`,

  // ─── Match Rounds ────────────────────────────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS match_rounds (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    match_id    UUID REFERENCES matches(id) ON DELETE CASCADE,
    question_id UUID REFERENCES questions(id),
    round_num   INTEGER NOT NULL,
    started_at  TIMESTAMPTZ,
    ended_at    TIMESTAMPTZ
  )`,

  // ─── Submissions ─────────────────────────────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS submissions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID REFERENCES users(id),
    question_id     UUID REFERENCES questions(id),
    match_id        UUID REFERENCES matches(id),
    round_num       INTEGER,
    language_id     INTEGER NOT NULL,
    language_name   VARCHAR(50),
    code            TEXT NOT NULL,
    status          VARCHAR(30) DEFAULT 'pending',
    verdict         VARCHAR(30),
    runtime_ms      INTEGER,
    memory_kb       INTEGER,
    passed_cases    INTEGER DEFAULT 0,
    total_cases     INTEGER DEFAULT 0,
    judge0_token    VARCHAR(255),
    submitted_at    TIMESTAMPTZ DEFAULT NOW()
  )`,
];

export async function runMigrations() {
  const client = await pool.connect();
  try {
    console.log("Running migrations...");
    for (const sql of migrations) {
      await client.query(sql);
    }
    console.log("✅ All migrations complete");
  } catch (err) {
    console.error("Migration failed:", err);
    throw err;
  } finally {
    client.release();
  }
}

runMigrations().then(() => process.exit(0)).catch(() => process.exit(1));
import pg from 'pg';

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 3000,
});
// Không để process chết khi Postgres restart
pool.on('error', (err) => console.error('pg pool error:', err.message));

export async function migrate() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS links (
      id         SERIAL PRIMARY KEY,
      code       VARCHAR(32) UNIQUE NOT NULL,
      url        TEXT NOT NULL,
      title      VARCHAR(120) NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS clicks (
      id         BIGSERIAL PRIMARY KEY,
      link_id    INTEGER NOT NULL REFERENCES links(id) ON DELETE CASCADE,
      clicked_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS clicks_link_time ON clicks(link_id, clicked_at);
  `);
}

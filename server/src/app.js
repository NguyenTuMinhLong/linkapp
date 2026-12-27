import express from 'express';
import { generateCode, validateLink } from './validate.js';
import { metricsMiddleware, register, linksCreated, redirects } from './metrics.js';

const SELECT = `
  SELECT l.id, l.code, l.url, l.title, l.created_at, l.updated_at,
         COUNT(c.id)::int AS clicks
  FROM links l LEFT JOIN clicks c ON c.link_id = l.id`;

const parseId = (raw) => (/^[1-9]\d{0,8}$/.test(raw) ? Number(raw) : null);

export function createApp({ pool, version = 'dev' }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(metricsMiddleware);
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', async (req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok', db: 'up', version });
    } catch {
      res.status(503).json({ status: 'error', db: 'down', version });
    }
  });

  // Nginx KHÔNG proxy /metrics, app chỉ nghe 127.0.0.1
  app.get('/metrics', async (req, res) => {
    res.set('Content-Type', register.contentType);
    res.send(await register.metrics());
  });

  app.get('/api/links', async (req, res) => {
    const { rows } = await pool.query(`${SELECT} GROUP BY l.id ORDER BY l.id DESC LIMIT 200`);
    res.json(rows);
  });

  app.get('/api/links/:id', async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(404).json({ error: 'Không tìm thấy' });
    const { rows } = await pool.query(`${SELECT} WHERE l.id = $1 GROUP BY l.id`, [id]);
    if (!rows.length) return res.status(404).json({ error: 'Không tìm thấy' });
    const daily = await pool.query(
      `SELECT to_char(clicked_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') AS day,
              COUNT(*)::int AS clicks
       FROM clicks WHERE link_id = $1 GROUP BY 1 ORDER BY 1 DESC LIMIT 14`, [id]);
    res.json({ ...rows[0], daily: daily.rows });
  });

  app.post('/api/links', async (req, res) => {
    const { value, errors } = validateLink(req.body);
    if (errors) return res.status(400).json({ errors });
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = value.code || generateCode();
      const { rows } = await pool.query(
        `INSERT INTO links (code, url, title) VALUES ($1, $2, $3)
         ON CONFLICT (code) DO NOTHING RETURNING *`, [code, value.url, value.title]);
      if (rows.length) {
        linksCreated.inc();
        return res.status(201).json({ ...rows[0], clicks: 0 });
      }
      if (value.code) return res.status(409).json({ errors: { code: 'Mã này đã được dùng' } });
    }
    res.status(500).json({ error: 'Không sinh được mã, thử lại' });
  });

  app.put('/api/links/:id', async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(404).json({ error: 'Không tìm thấy' });
    const { value, errors } = validateLink(req.body);
    if (errors) return res.status(400).json({ errors });
    try {
      const { rows } = await pool.query(
        `UPDATE links SET url = $1, title = $2, code = COALESCE(NULLIF($3, ''), code), updated_at = now()
         WHERE id = $4 RETURNING *`, [value.url, value.title, value.code, id]);
      if (!rows.length) return res.status(404).json({ error: 'Không tìm thấy' });
      res.json(rows[0]);
    } catch (err) {
      if (err.code === '23505') return res.status(409).json({ errors: { code: 'Mã này đã được dùng' } });
      throw err;
    }
  });

  app.delete('/api/links/:id', async (req, res) => {
    const id = parseId(req.params.id);
    const result = id ? await pool.query('DELETE FROM links WHERE id = $1', [id]) : { rowCount: 0 };
    if (!result.rowCount) return res.status(404).json({ error: 'Không tìm thấy' });
    res.status(204).end();
  });

  app.get('/r/:code', async (req, res) => {
    const { rows } = await pool.query('SELECT id, url FROM links WHERE code = $1', [req.params.code]);
    if (!rows.length) return res.status(404).send('Link không tồn tại');
    await pool.query('INSERT INTO clicks (link_id) VALUES ($1)', [rows[0].id]);
    redirects.inc();
    res.redirect(302, rows[0].url);
  });

  app.use((req, res) => res.status(404).json({ error: 'Không tìm thấy' }));

  // Express 5 tự chuyển lỗi async vào đây
  app.use((err, req, res, next) => {
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status >= 500 ? 'Lỗi server' : 'Request không hợp lệ' });
  });

  return app;
}

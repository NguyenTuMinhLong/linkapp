import { readFileSync } from 'node:fs';
import { createApp } from './app.js';
import { pool, migrate } from './db.js';

const port = Number(process.env.PORT || 8080);
let version = 'dev';
try {
  version = readFileSync(new URL('../VERSION', import.meta.url), 'utf8').trim();
} catch { /* chạy local thì không có file VERSION */ }

await migrate();
const server = createApp({ pool, version }).listen(port, '127.0.0.1', () =>
  console.log(`linkapp ${version} listening on 127.0.0.1:${port}`));

for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => server.close(() => pool.end().then(() => process.exit(0))));
}

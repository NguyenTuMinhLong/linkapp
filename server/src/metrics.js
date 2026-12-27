import client from 'prom-client';

export const register = new client.Registry();
client.collectDefaultMetrics({ register });

const requests = new client.Counter({
  name: 'http_requests_total',
  help: 'Tổng số HTTP request',
  labelNames: ['method', 'route', 'status'],
  registers: [register],
});
const duration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Thời gian xử lý request',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5],
  registers: [register],
});
export const linksCreated = new client.Counter({
  name: 'links_created_total', help: 'Số link được tạo', registers: [register],
});
export const redirects = new client.Counter({
  name: 'link_redirects_total', help: 'Số lượt redirect', registers: [register],
});

export function metricsMiddleware(req, res, next) {
  const end = duration.startTimer();
  res.on('finish', () => {
    // Dùng route pattern (/api/links/:id), không dùng URL thật, để label không phình vô hạn
    const route = req.route ? req.baseUrl + req.route.path : 'unmatched';
    const labels = { method: req.method, route, status: res.statusCode };
    requests.inc(labels);
    end(labels);
  });
  next();
}

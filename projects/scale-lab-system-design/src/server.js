'use strict';
const http = require('http');
const { UrlShortener, TokenBucket } = require('./core');

const shortener = new UrlShortener();
const limiter = new TokenBucket({ capacity: 60, refillPerSecond: 1 });

function send(res, code, body) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const client = req.headers['x-client-id'] || req.socket.remoteAddress;
  if (!limiter.allow(client)) return send(res, 429, { error: 'rate limit exceeded' });

  if (req.method === 'POST' && url.pathname === '/api/shorten') {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      try {
        const { url: longUrl } = JSON.parse(raw || '{}');
        const code = shortener.shorten(longUrl);
        send(res, 201, { code, shortUrl: `/r/${code}` });
      } catch (e) { send(res, 400, { error: e.message }); }
    });
    return undefined;
  }
  if (req.method === 'GET' && url.pathname.startsWith('/r/')) {
    const target = shortener.resolve(url.pathname.slice(3));
    if (!target) return send(res, 404, { error: 'unknown code' });
    res.writeHead(302, { Location: target });
    return res.end();
  }
  if (req.method === 'GET' && url.pathname.startsWith('/api/stats/')) {
    const stats = shortener.stats(url.pathname.split('/').pop());
    return stats ? send(res, 200, { ...stats, cache: shortener.cache.stats() })
                 : send(res, 404, { error: 'unknown code' });
  }
  if (req.method === 'GET' && url.pathname === '/health') return send(res, 200, { ok: true });
  return send(res, 404, { error: 'not found' });
});

if (require.main === module) {
  const port = process.env.PORT || 4174;
  server.listen(port, () => console.log(`ScaleLab: http://localhost:${port}`));
}
module.exports = server;

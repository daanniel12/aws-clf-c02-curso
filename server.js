const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.vtt': 'text/vtt; charset=utf-8',
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  console.log(`[REQ] ${req.method} ${urlPath} range=${req.headers.range || '-'}`);

  if (urlPath === '/favicon.ico') {
    res.writeHead(204);
    return res.end();
  }

  let rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const fullPath = path.resolve(ROOT, rel);
  if (!fullPath.startsWith(ROOT)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    return res.end('Forbidden');
  }

  fs.stat(fullPath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Not found');
    }

    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME[ext] || 'application/octet-stream';
    const size = stat.size;
    const range = req.headers.range;

    const common = {
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
      'Last-Modified': stat.mtime.toUTCString(),
      'ETag': `"${stat.size}-${Math.floor(stat.mtimeMs)}"`,
      'Access-Control-Allow-Origin': '*',
    };

    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!m) {
        res.writeHead(416, { 'Content-Range': `bytes */${size}` });
        return res.end();
      }
      let start = m[1] ? parseInt(m[1], 10) : size - parseInt(m[2], 10);
      let end = m[2] ? parseInt(m[2], 10) : size - 1;
      if (isNaN(start) || isNaN(end) || start < 0 || start >= size || end < start) {
        res.writeHead(416, { 'Content-Range': `bytes */${size}` });
        return res.end();
      }
      end = Math.min(end, size - 1);
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        ...common,
        'Content-Range': `bytes ${start}-${end}/${size}`,
        'Content-Length': chunkSize,
      });
      if (req.method === 'HEAD') return res.end();
      const stream = fs.createReadStream(fullPath, { start, end });
      stream.on('error', () => res.destroy());
      return stream.pipe(res);
    }

    res.writeHead(200, {
      ...common,
      'Content-Length': size,
    });
    if (req.method === 'HEAD') return res.end();
    const stream = fs.createReadStream(fullPath);
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  });
});

server.listen(PORT, '::', () => {
  console.log(`Curso AWS CLF-C02 rodando em http://localhost:${PORT}/`);
});

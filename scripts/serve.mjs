// Serveur local avec compression gzip, comme un hébergeur statique.
//   npm run serve   →  http://localhost:8000
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.avif': 'image/avif', '.webp': 'image/webp' };
const PORT = Number(process.env.PORT) || 8000;

export const server = createServer(async (req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = path.join(DIST, url === '/' ? 'index.html' : url);
  if (!f.startsWith(DIST + path.sep)) { res.writeHead(403).end(); return; }
  try {
    if ((await stat(f)).isDirectory()) f = path.join(f, 'index.html');
    let body = await readFile(f);
    const type = TYPES[path.extname(f)] ?? 'application/octet-stream';
    const head = {
      'Content-Type': type,
      'Cache-Control': url.startsWith('/js/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    };
    if (type.startsWith('text/') && /gzip/.test(req.headers['accept-encoding'] ?? '')) {
      body = gzipSync(body, { level: 6 });
      head['Content-Encoding'] = 'gzip';
    }
    res.writeHead(200, { ...head, 'Content-Length': body.length }).end(body);
  } catch {
    res.writeHead(404).end('404');
  }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  server.listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}`));
}

// Serveur local de discover/ avec URL propres : /richat, /ouadane, /fin…
// Toute adresse sans extension renvoie index.html (la page choisit alors sa section).
//   npm run discover   →  http://localhost:8200
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'discover');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.avif': 'image/avif', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json' };
const PORT = Number(process.env.PORT) || 8200;

createServer(async (req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = path.join(ROOT, url);
  if (f !== ROOT && !f.startsWith(ROOT + path.sep)) { res.writeHead(403).end(); return; }
  try {
    if (!path.extname(url)) f = path.join(ROOT, 'index.html');      // URL d'une page → la page unique
    if ((await stat(f)).isDirectory()) f = path.join(f, 'index.html');
    let body = await readFile(f);
    const type = TYPES[path.extname(f)] ?? 'application/octet-stream';
    // Les images et la police sont stables : on les met en cache longue durée pour qu'une
    // actualisation les reprenne du cache (téléchargement ≈ 0) au lieu de les re-télécharger.
    // Le HTML reste en « no-cache » (revalidé) pour toujours servir la dernière version.
    const ext = path.extname(f);
    const cacheable = ['.avif', '.webp', '.jpg', '.png', '.woff2', '.woff'].includes(ext);
    const head = { 'Content-Type': type,
      'Cache-Control': cacheable ? 'public, max-age=604800' : 'no-cache' };
    if (type.startsWith('text/') && /gzip/.test(req.headers['accept-encoding'] ?? '')) {
      body = gzipSync(body, { level: 6 });
      head['Content-Encoding'] = 'gzip';
    }
    res.writeHead(200, { ...head, 'Content-Length': body.length }).end(body);
  } catch {
    res.writeHead(404).end('404');
  }
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}`));

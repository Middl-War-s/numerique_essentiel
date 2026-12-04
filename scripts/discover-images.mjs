// Règle EROOM pour discover/ : chaque page pèse au plus 2/3 de la page précédente
// visitée, sans descendre sous le SEUIL. La page choisit donc, pendant la visite,
// une version de sa photo qui tient dans le budget.
//
// Ce script génère, pour chaque lieu, une échelle de versions AVIF :
//   SEUIL, SEUIL × 1,5, SEUIL × 1,5², … jusqu'à la qualité maximale de la source.
// La meilleure qualité possible est choisie pour chaque palier. Le manifeste
// (url, octets, largeur) est ensuite injecté dans discover/index.html.
//   npm run discover:images
import sharp from 'sharp';
import { readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'discover', 'sources');
const OUT = path.join(ROOT, 'discover', 'images');
const HTML = path.join(ROOT, 'discover', 'index.html');

export const SEUIL = 24_000; // octets : poids minimal d'une page de lieu (photo ≈ 480–560 px)
const STEP = 1.6;            // paliers communs à tous les lieux : ⅔ × 1,6 ≈ 1,07, donc une version un peu
                             // sous son palier laisse encore passer le palier inférieur au changement de page
const MAX_W = 1200;          // côté max (cadre ≈ 600 px CSS × 2 en Retina)
const MIN_W = 400;
const WIDTHS = [400, 480, 560, 640, 720, 800, 900, 1000, 1100, 1200];
const Q_MIN = 30, Q_PREF = 62, Q_MAX = 90;

const html = await readFile(HTML, 'utf8');
const ids = [...html.matchAll(/^\s*\{ id: '([\w-]+)'/gm)].map((m) => m[1]);
const files = await readdir(SRC);
const srcOf = (id) => {
  const f = files.find((x) => x.startsWith(id + '.'));
  if (!f) throw new Error(`Pas de photo source pour « ${id} » dans discover/sources/`);
  return path.join(SRC, f);
};

const encode = (src, w, q) => sharp(src)
  .resize(w, w, { fit: 'cover', position: sharp.strategy.attention, withoutEnlargement: true })
  .avif({ quality: q, effort: 4 })
  .toBuffer();

// plus grand élément de xs (croissant) tel que f(x) tienne dans le budget
async function largest(xs, f, budget) {
  let lo = 0, hi = xs.length - 1, best = null;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1, b = await f(xs[mid]);
    if (b.length <= budget) { best = { x: xs[mid], b }; lo = mid + 1; } else hi = mid - 1;
  }
  return best;
}
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// meilleure version qui tient dans `budget` : la plus grande image à qualité Q_PREF,
// puis la qualité la plus haute à cette taille (ou, si même 400 px ne tient pas, qualité abaissée)
async function fit(src, maxW, budget) {
  const ws = [...WIDTHS.filter((w) => w < maxW), maxW];
  const r = await largest(ws, (w) => encode(src, w, Q_PREF), budget);
  if (r) {
    const q = await largest(range(Q_PREF, Q_MAX), (q) => encode(src, r.x, q), budget);
    return { w: r.x, q: q.x, b: q.b };
  }
  const q = await largest(range(Q_MIN, Q_PREF), (q) => encode(src, MIN_W, q), budget);
  if (!q) throw new Error(`${path.basename(src)} : impossible de tenir dans ${budget} o`);
  return { w: MIN_W, q: q.x, b: q.b };
}

async function ladder(id) {
  const src = srcOf(id);
  const { width, height } = await sharp(src).metadata();
  const maxW = Math.min(MAX_W, width, height);
  const top = (await encode(src, maxW, Q_MAX)).length;   // poids de la meilleure qualité utile
  const out = [];
  for (let t = SEUIL; ; t = Math.floor(t * STEP)) {
    const v = await fit(src, maxW, Math.min(t, top));
    if (!out.length || v.b.length > out.at(-1).b.length * 1.15) out.push(v);
    if (t >= top) break;
  }
  return out.reverse(); // du plus lourd au plus léger
}

for (const f of await readdir(OUT)) await rm(path.join(OUT, f));
const manifest = {};
await Promise.all(ids.map(async (id) => {
  const vs = await ladder(id);
  manifest[id] = [];
  for (const [k, v] of vs.entries()) {
    const url = `images/${id}-${vs.length - 1 - k}.avif`;
    await writeFile(path.join(ROOT, 'discover', url), v.b);
    manifest[id].push([url, v.b.length, v.w]);
  }
}));

// Vérification : la plus petite version de chaque lieu tient sous le seuil
let ok = true;
for (const id of ids) {
  const v = manifest[id];
  if (v.at(-1)[1] > SEUIL) { ok = false; console.log(`ÉCHEC ${id} : plus petite version ${v.at(-1)[1]} o > seuil`); }
  console.log(id.padEnd(12) + v.map(([, b, w]) => `${(b / 1000).toFixed(1)}K/${w}px`).join('  '));
}

// Injection du manifeste dans la page (ordre de la page conservé)
const ordered = Object.fromEntries(ids.map((id) => [id, manifest[id]]));
const line = `const SEUIL = ${SEUIL}; const VARIANTS = ${JSON.stringify(ordered)}; // généré par npm run discover:images`;
const re = /^const SEUIL = .*\/\/ généré par npm run discover:images$/m;
if (!re.test(html)) throw new Error('Marqueur « const SEUIL = … // généré par npm run discover:images » absent de index.html');
await writeFile(HTML, html.replace(re, line));
console.log(`\nSeuil ${SEUIL / 1000} Ko · ${ids.length} lieux · manifeste injecté dans discover/index.html · ${ok ? 'OK' : 'ÉCHEC'}`);
process.exitCode = ok ? 0 : 1;

// Génère le site dans dist/ et vérifie la règle EROOM.
//   npm run build
// - Variantes d'images AVIF (+ WebP de secours) avec sharp.
// - Scène Three.js bundlée et réduite aux seules classes utilisées par esbuild.
// - Une page par lieu qui a une photo, avec le manifeste des poids réels.
// - Échoue (code 1) si une page ne peut pas descendre sous le seuil
//   ou si un parcours simulé viole la règle des 2/3.
import { build, transform } from 'esbuild';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src'), CONTENT = path.join(ROOT, 'content'), DIST = path.join(ROOT, 'dist');

export const SEUIL = 12_000;   // octets (1 Ko = 1 000 octets, comme les DevTools)
const TW = 1.35;               // largeur angulaire de la photo dans le panorama (radians, ≈ 77°)
// [largeur px, qualité AVIF], du plus riche au plus léger
const WIDTHS = [[940, 50], [760, 48], [600, 45], [480, 42], [380, 40], [300, 36], [240, 30]];
const THREE_MIN_W = 380;       // la 3D Three.js n'est proposée qu'avec une image de 380 px ou plus
const IMG_SEUIL = 4_500;       // octets max pour l'image du niveau seuil (le reste = coquille HTML)

const gz = (b) => gzipSync(b, { level: 6 }).length;          // niveau des serveurs web courants
const h8 = (b) => createHash('sha1').update(b).digest('hex').slice(0, 8);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const hex = (c) => '#' + c.map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
const size = async (f) => (await stat(f)).size;

const photos = new Map();
async function photoVariants(name) {
  if (photos.has(name)) return photos.get(name);
  const src = path.join(CONTENT, 'photos', `${name}.png`);
  const { width: w0, height: h0 } = await sharp(src).metadata();
  const band = Math.max(1, Math.floor(h0 / 8));
  const avg = async (top) => {
    const { data } = await sharp(src).extract({ left: 0, top, width: w0, height: band })
      .resize(1, 1, { kernel: 'cubic', fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return [...data].map((x) => Math.round((x / 255) * 1000) / 1000);
  };
  const info = { asp: +(w0 / h0).toFixed(4), sky: await avg(0), ground: await avg(h0 - band), v: [] };
  const enc = (w, q, out) => sharp(src).resize(w).avif({ quality: q, effort: 4 }).toFile(out);
  info.v = await Promise.all(WIDTHS.map(async ([w, q0]) => {
    const out = path.join(DIST, 'img', `${name}-${w}.avif`);
    let q = q0;
    await enc(w, q, out);
    // plus petite variante : on baisse la qualité jusqu'à tenir dans le budget image du seuil
    while (w === WIDTHS.at(-1)[0] && (await size(out)) > IMG_SEUIL && q > 12) await enc(w, (q -= 3), out);
    return [w, `img/${name}-${w}.avif`, await size(out)];
  }));
  const fbw = WIDTHS.at(-1)[0], fb = path.join(DIST, 'img', `${name}-${fbw}.webp`);
  await sharp(src).resize(fbw).webp({ quality: 45, effort: 6 }).toFile(fb);
  info.fb = [`img/${name}-${fbw}.webp`, await size(fb)];
  photos.set(name, info);
  return info;
}

async function main() {
  await rm(DIST, { recursive: true, force: true });
  await mkdir(path.join(DIST, 'img'), { recursive: true });
  await mkdir(path.join(DIST, 'js'));

  // Scène Three.js : un seul fichier, uniquement les classes importées, nom à empreinte (cache longue durée)
  const bundle = await build({
    entryPoints: [path.join(SRC, 'scene3d.js')], bundle: true, minify: true, format: 'esm',
    target: 'es2020', write: false, legalComments: 'none',
    banner: { js: '/* three.js r187, MIT License, https://threejs.org */' },
  });
  const scene = bundle.outputFiles[0].contents;
  const sceneUrl = `js/scene3d-${h8(scene)}.js`;
  await writeFile(path.join(DIST, sceneUrl), scene);
  const sceneW = gz(scene);

  const data = JSON.parse(await readFile(path.join(CONTENT, 'lieux.json'), 'utf8'));
  const pages = [data.accueil, ...data.lieux.filter((l) => l.photo)];
  const template = await readFile(path.join(SRC, 'template.html'), 'utf8');
  const cssSrc = await readFile(path.join(SRC, 'style.css'), 'utf8');
  const js = (await transform(await readFile(path.join(SRC, 'eroom.js'), 'utf8'), { minify: true, target: 'es2020' })).code.trim();
  const rapport = {};

  for (const [i, p] of pages.entries()) {
    const ph = await photoVariants(p.photo);
    const V = [];
    for (const [w, url, o] of ph.v) {
      V.push([0, o, url, o, w]);
      if (w >= THREE_MIN_W) V.push([1, sceneW + o, url, o, w]);
    }
    V.sort((a, b) => b[1] - a[1]);

    const menu = data.lieux.map((l) => l.photo
      ? `<li><a href="${l.slug}.html"${l.slug === p.slug ? ' aria-current="page"' : ''}>${esc(l.name)}</a></li>`
      : `<li><span>${esc(l.name)} · bientôt</span></li>`);
    let extra = '';
    if (p.slug === 'index') {
      menu.unshift('<li><a href="index.html" aria-current="page">Accueil</a></li>');
      extra = '<ul class="lieux" aria-label="Lieux">' + data.lieux.map((l) => l.photo
        ? `<li><a href="${l.slug}.html">${esc(l.name)}</a></li>`
        : `<li><span title="Bientôt">${esc(l.name)}</span></li>`).join('') + '</ul>';
    } else menu.unshift('<li><a href="index.html">Accueil</a></li>');
    const label = (x) => (x.slug === 'index' ? 'Accueil' : x.name);
    const prv = pages.at(i - 1), nxt = pages[(i + 1) % pages.length];
    const prevnext = `<a class="p" href="${prv.slug}.html">← ${esc(label(prv))}</a><a class="n" href="${nxt.slug}.html">${esc(label(nxt))} →</a>`;

    const css = (await transform(cssSrc.replace('{{skyhex}}', hex(ph.sky)).replace('{{grhex}}', hex(ph.ground)),
      { loader: 'css', minify: true })).code.trim();
    const smallest = ph.v.at(-1);

    const render = (shell) => {
      const payload = {
        seuil: SEUIL, shell, scene: [sceneUrl, sceneW], fb: ph.fb,
        P: { asp: ph.asp, tw: TW, sky: ph.sky, ground: ph.ground }, V,
      };
      const repl = {
        title: esc(p.slug === 'index' ? 'Mauritanie 360° : voyage immersif et sobre' : `${p.name} · Mauritanie 360°`),
        desc: esc(p.desc), css, menu: menu.join(''), alt: esc(p.alt), nsavif: smallest[1], nswebp: ph.fb[0],
        region: esc(p.region), name: esc(p.name), extra, prevnext, seuil: `${SEUIL / 1000} Ko`,
        data: JSON.stringify(payload).replace(/<\//g, '<\\/'), js,
      };
      return template.replace(/\{\{(\w+)\}\}/g, (_, k) => repl[k]);
    };

    // Le poids de la coquille HTML est injecté dans la page elle-même : quelques passes + 8 % de marge
    let shell = 0, html = '';
    for (let k = 0; k < 3; k++) { html = render(shell); shell = Math.ceil(gz(Buffer.from(render(shell))) * 1.08); }
    html = render(shell);
    await writeFile(path.join(DIST, `${p.slug}.html`), html);
    rapport[p.slug] = { shell, V };
  }

  // ---------- Vérifications ----------
  let ok = true;
  const k = (o) => (o / 1000).toFixed(1).padStart(7) + 'K';
  console.log(`Scène Three.js bundlée : ${(sceneW / 1000).toFixed(1)} Ko (gzip)\n`);
  console.log('page'.padEnd(12) + 'coquille'.padStart(9) + 'max'.padStart(9) + 'min'.padStart(9) + `  seuil ${SEUIL / 1000} Ko`);
  for (const [slug, r] of Object.entries(rapport)) {
    const mn = r.shell + r.V.at(-1)[1];
    ok &&= mn <= SEUIL;
    console.log(slug.padEnd(12) + k(r.shell) + ' ' + k(r.shell + r.V[0][1]) + ' ' + k(mn) + '  ' + (mn <= SEUIL ? 'OK' : 'ÉCHEC'));
  }
  // Parcours simulés : deux tours du site depuis chaque page de départ
  const slugs = Object.keys(rapport);
  for (let s = 0; s < slugs.length; s++) {
    let prev = null; const chemin = [];
    for (let n = 0; n < 2 * slugs.length; n++) {
      const slug = slugs[(s + n) % slugs.length], r = rapport[slug];
      const budget = prev === null ? Infinity : Math.max(SEUIL, Math.floor(prev * 2 / 3));
      const v = r.V.find((x) => r.shell + x[1] <= budget) ?? r.V.at(-1);
      const w = r.shell + v[1];
      if (w > budget) { ok = false; console.log(`  VIOLATION : ${slug} ${w} > ${budget}`); }
      chemin.push(Math.round(w / 1000) + (v[0] ? '*' : ''));
      prev = w;
    }
    if (s === 0) console.log('\nParcours type (Ko, * = Three.js) : ' + chemin.join(' → '));
  }
  console.log('\nRègle EROOM : ' + (ok ? 'respectée sur tous les parcours simulés' : 'ÉCHEC'));
  process.exitCode = ok ? 0 : 1;
}

await main();

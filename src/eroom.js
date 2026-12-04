(() => {
const D = document, $ = (s) => D.querySelector(s);
const M = JSON.parse($('#eroom-data').textContent);
// M = { seuil, shell, scene:[url,octets] (Three.js inclus), fb:[url,octets], P:{asp,tw,sky,ground},
//       V:[[moteur(1=Three.js,0=WebGL léger), octetsRessources, urlImage, octetsImage, largeur], ...] (du plus lourd au plus léger) }
const KEY = 'eroom';
const load = () => { try { return JSON.parse(sessionStorage[KEY]) } catch (e) { return { p: [], t: 0 } } };
const save = (s) => { try { sessionStorage[KEY] = JSON.stringify(s) } catch (e) {} };
const ko = (o) => (o / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' Ko';

const gl0 = (() => { try { return !!D.createElement('canvas').getContext('webgl') } catch (e) { return false } })();
const st = load();
const prev = st.p[st.p.length - 1];
const budget = prev ? Math.max(M.seuil, Math.floor(prev.w * 2 / 3)) : Infinity;
const V = M.V.filter((v) => gl0 || !v[0]);
const v = V.find((x) => M.shell + x[1] <= budget) || V[V.length - 1];
const assets = [[v[2], v[3]]];
if (v[0]) assets.push(M.scene);

// Enregistre tout de suite une estimation : la règle tient même si le visiteur part avant la fin du chargement
const entry = { u: location.pathname, w: M.shell + v[1], b: budget, m: v[0], i: v[4] };
const idx = st.p.push(entry) - 1; st.t += entry.w; save(st);

// ---------- Bandeau ----------
function bandeau(final) {
  const s = load(), ok = entry.w <= entry.b;
  $('#ep').textContent = ko(entry.w) + (final ? '' : ' (est.)');
  $('#es').textContent = ko(s.t) + ' · ' + s.p.length + ' p.';
  $('#eb').textContent = entry.b === Infinity ? 'référence' : ko(entry.b);
  $('#ek').textContent = entry.b === Infinity ? '★' : ok ? '✅' : '❌';
  $('#ek').title = ok ? 'Règle EROOM respectée' : 'Règle dépassée';
  $('#eg').textContent = (entry.m ? 'Three.js (3D riche)' : gl0 ? 'WebGL léger' : 'image animée') + ', image ' + entry.i + ' px';
  const w = s.p.slice(-14).map((x) => x.w), mx = Math.max(...w, 1);
  $('#sp').innerHTML = '<polyline fill="none" stroke="currentColor" stroke-width="1.5" points="' +
    w.map((x, i) => (w.length < 2 ? 30 : i * 60 / (w.length - 1)).toFixed(1) + ',' + (15 - x / mx * 13).toFixed(1)).join(' ') + '"/>';
}
bandeau(false);
$('#er').onclick = () => { sessionStorage.removeItem(KEY); location.reload(); };

// Mesure réelle : octets compressés de la page et de ses ressources (cache ou non)
function mesure() {
  const nav = performance.getEntriesByType('navigation')[0];
  let w = (nav && nav.encodedBodySize) || M.shell;
  for (const [u, o] of assets) {
    const e = performance.getEntriesByName(new URL(u, location.href).href)[0];
    w += (e && e.encodedBodySize) || o;
  }
  const s = load(), i = idx < s.p.length ? idx : s.p.length - 1;
  s.t += w - s.p[i].w; s.p[i].w = entry.w = w; save(s);
  bandeau(true);
}

// Retour arrière depuis le cache du navigateur : on revérifie le budget
addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  const s = load(), last = s.p[s.p.length - 1];
  const b = last ? Math.max(M.seuil, Math.floor(last.w * 2 / 3)) : Infinity;
  if (entry.w > b) { location.reload(); return; }
  entry.b = b; s.p.push({ ...entry }); s.t += entry.w; save(s); bandeau(true);
});

// ---------- Vue 360° ----------
const cv = $('#cv'), hint = $('#hint');
const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
const view = { yaw: 0, pitch: 0, fov: innerHeight > innerWidth ? 92 : 70 };
let eng, t0 = performance.now(), touche = false, raf = 0;

function tick() {
  raf = 0;
  const t = (performance.now() - t0) / 1000;
  if (!touche && !reduit) view.yaw = Math.sin(t * 0.18) * 0.3; // balancement d'invitation
  eng.frame(t);
  if (eng.continuous || (!touche && !reduit && t < 14)) req();
}
const req = () => { if (eng && !raf) raf = requestAnimationFrame(tick); };
function taille() {
  const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio, eng && eng.continuous ? 2 : 1.5);
  const w = Math.round(r.width * d), h = Math.round(r.height * d);
  if (eng) { if (!eng.continuous) { cv.width = w; cv.height = h; } eng.resize(w, h); req(); }
}
const bouge = () => { if (!touche) { touche = true; hint.classList.add('off'); } req(); };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

const ptr = new Map();
let pinch = 0;
cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); });
cv.addEventListener('pointermove', (e) => {
  const p = ptr.get(e.pointerId); if (!p) return;
  if (ptr.size === 2) {
    const [a, b] = [...ptr.values()], d0 = Math.hypot(a[0] - b[0], a[1] - b[1]);
    ptr.set(e.pointerId, [e.clientX, e.clientY]);
    const [c, f] = [...ptr.values()], d1 = Math.hypot(c[0] - f[0], c[1] - f[1]);
    view.fov = clamp(view.fov * d0 / d1, 35, 100);
  } else {
    const k = 0.0045 * view.fov / 70;
    view.yaw += (e.clientX - p[0]) * k;
    view.pitch = clamp(view.pitch + (e.clientY - p[1]) * k, -1.2, 1.2);
    ptr.set(e.pointerId, [e.clientX, e.clientY]);
  }
  bouge();
});
const up = (e) => ptr.delete(e.pointerId);
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', (e) => { e.preventDefault(); view.fov = clamp(view.fov + e.deltaY * 0.03, 35, 100); bouge(); }, { passive: false });
cv.addEventListener('keydown', (e) => {
  const k = { ArrowLeft: [0.12, 0, 0], ArrowRight: [-0.12, 0, 0], ArrowUp: [0, 0.08, 0], ArrowDown: [0, -0.08, 0], '+': [0, 0, -5], '-': [0, 0, 5] }[e.key];
  if (!k) return;
  e.preventDefault();
  view.yaw += k[0]; view.pitch = clamp(view.pitch + k[1], -1.2, 1.2); view.fov = clamp(view.fov + k[2], 35, 100);
  bouge();
});
addEventListener('resize', taille);

// Moteur léger : un seul shader plein écran (ciel, soleil, dunes, panorama photo), environ 1,5 Ko
function micro(img) {
  const g = cv.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
  const sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); return o; };
  const pr = g.createProgram();
  g.attachShader(pr, sh(g.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
  g.attachShader(pr, sh(g.FRAGMENT_SHADER, `precision mediump float;
uniform vec2 R;uniform vec3 V,S,G;uniform vec2 P;uniform float T;uniform sampler2D I;
void main(){vec2 p=(2.*gl_FragCoord.xy-R)/R.y;vec3 d=normalize(vec3(p*V.z,-1.));
float c=cos(V.y),s=sin(V.y);d=vec3(d.x,d.y*c-d.z*s,d.y*s+d.z*c);
c=cos(V.x);s=sin(V.x);d=vec3(d.x*c+d.z*s,d.y,d.z*c-d.x*s);
vec3 h=mix(mix(G,vec3(1.),.35),S,.3),col=mix(h,S,smoothstep(-.05,.55,d.y));
float k=max(dot(d,normalize(vec3(.7,.2,-.7))),0.);col+=vec3(1.,.78,.5)*(pow(k,300.)*2.+pow(k,8.)*.3);
if(d.y<0.){vec2 q=d.xz/-d.y;float f=sin(q.x*.8+sin(q.y*.45+T*.05)*2.2)*.5+.5;col=mix(h,G*(.72+.4*f),exp(-length(q)*.05));}
float a=atan(d.x,-d.z),y=d.y/length(d.xz);vec2 u=vec2(a/P.x+.5,.5-y*P.y/P.x);
float m=smoothstep(0.,.1,u.x)*(1.-smoothstep(.9,1.,u.x))*smoothstep(0.,.06,u.y)*(1.-smoothstep(.94,1.,u.y));
if(m>0.)col=mix(col,texture2D(I,u).rgb,m);gl_FragColor=vec4(col,1.);}`));
  g.linkProgram(pr); g.useProgram(pr);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
  g.bindTexture(g.TEXTURE_2D, g.createTexture());
  g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, img);
  for (const [n, x] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, n, x);
  const U = (n) => g.getUniformLocation(pr, n);
  g.uniform3fv(U('S'), M.P.sky); g.uniform3fv(U('G'), M.P.ground); g.uniform2f(U('P'), M.P.tw, M.P.asp);
  return {
    resize(w, h) { g.viewport(0, 0, w, h); g.uniform2f(U('R'), w, h); },
    frame(t) { g.uniform3f(U('V'), view.yaw, view.pitch, Math.tan(view.fov * Math.PI / 360)); g.uniform1f(U('T'), t); g.drawArrays(g.TRIANGLES, 0, 3); },
  };
}

// Chargement de l'image du niveau choisi (jamais présente dans le HTML statique)
const img = new Image();
img.decoding = 'async';
img.onerror = () => { if (img.src.indexOf(M.fb[0]) < 0) { assets.push(M.fb); img.src = M.fb[0]; } };
img.onload = async () => {
  try {
    if (v[0]) eng = (await import(M.scene[0])).create(cv, img, M.P, view);
    else if (gl0) eng = micro(img);
  } catch (e) { eng = gl0 ? micro(img) : null; }
  if (eng) { D.body.classList.add('on'); taille(); }
  else { const s = $('#still'); s.src = img.src; s.hidden = false; hint.classList.add('off'); }
  mesure();
};
img.src = v[2];
})();

# Mauritanie 360° — Défi EROOM, Nuit de l'Info 2026

> **Défi :** « Vous connaissez la loi de Moore ? Découvrez EROOM !! », proposé par Numérique Essentiel (thème **éco-conception**)
> **Lien du défi :** https://www.nuitdelinfo.com/defis/01a21de4-098c-77c2-af32-483d7b169aa9 · **Référence :** https://boavizta.org/eroom
> **Notre site :** une découverte **immersive en 3D à 360°** des lieux touristiques de Mauritanie, qui **s'allège à chaque page**.

---

## 0. Démarrage rapide

Prérequis : **Node.js 20+**. Pour les tests : Microsoft Edge installé (Playwright l'utilise, aucun navigateur à télécharger).

```bash
npm install
npm run build     # génère dist/ et vérifie la règle EROOM (code de sortie 1 si elle est violée)
npm run serve     # http://localhost:8000 (serveur local avec compression gzip, comme un hébergeur)
npm test          # 16 tests Playwright (ordinateur + mobile) : parcours réels, retour arrière, accessibilité
```

Le dossier `dist/` se déploie tel quel sur n'importe quel hébergeur statique (GitHub Pages, Netlify, Cloudflare Pages).

**Ajouter un lieu :** déposer `content/photos/<slug>.png`, puis ajouter `"photo": "<slug>"` à son entrée dans
`content/lieux.json`, et relancer le build. Les lieux sans photo apparaissent dans le menu avec la mention « bientôt ».

---

## 1. Comprendre le sujet

La **loi de Moore** dit que la puissance du matériel double régulièrement.
**EROOM** (Moore à l'envers) prend le contre-pied : en **optimisant le logiciel**, on obtient plus de
puissance utile sans changer de matériel.

Sur notre site : **chaque page visitée pèse au plus les 2/3 de la précédente**, jusqu'à un **seuil** de 12 Ko.

### 1.1 Règles du défi et nos réponses

| # | Exigence | Notre réponse |
|---|----------|---------------|
| R1 | Une information visible sur **tout le parcours** : poids de la **session** et de la **page courante** | Bandeau EROOM fixe en bas de chaque page : page, session, maximum autorisé, ✅/❌, courbe des pages visitées (§6) |
| R2 | Poids(page N) ≤ **2/3** × Poids(page N‑1), **ou** ≤ seuil | À chaque page, le navigateur choisit la version la plus riche qui tient dans le budget calculé à partir du poids **réel** de la page précédente (§5) |
| R3 | Choisir un **seuil minimum** | **12 Ko** (§4) |
| R4 | Première page **non gonflée** | Même gabarit pour toutes les pages. La page 1 est la version complète de l'expérience demandée (la 3D Three.js), sans aucun ajout inutile (§4.3) |

### 1.2 Contraintes de notre sujet

| # | Contrainte | Conséquence technique |
|---|------------|-----------------------|
| C1 | Chaque page présente **un lieu touristique mauritanien** | 1 page = 1 lieu, plus l'accueil |
| C2 | **Une image ou une scène 3D** explorable **à 360°**, avec le **nom du lieu** et une **description d'1 à 2 lignes** | La photo du lieu est posée sur un panorama courbe, dans un paysage 3D (ciel, soleil, dunes) que l'on fait tourner à 360° |
| C3 | **Three.js** pour une vraie 3D : textures réalistes, éclairage naturel, animations fluides | Three.js pour les premières pages. Ensuite, un **moteur WebGL maison de 1,5 Ko** prend le relais pour atteindre le seuil |
| C4 | Design élégant aux couleurs du désert : **sable, beige, terracotta, vert oasis** | Palette CSS + couleurs de ciel et de sol **extraites automatiquement de chaque photo** |
| C5 | Rapide, accessible, **entièrement responsive** | Mobile d'abord, tactile (glisser, pincer), clavier, `prefers-reduced-motion`, version sans JavaScript |

> **Le vrai défi :** Three.js pèse à lui seul **≈ 135 Ko** compressé, soit 11 fois le seuil. La 3D riche ne peut donc
> exister que sur les premières pages. Le site est conçu pour que la **même expérience à 360°**
> continue ensuite avec un moteur minuscule : c'est exactement l'idée d'EROOM.

---

## 2. Analyse des besoins

### 2.1 Qui utilise le site

| Acteur | Ce qu'il attend |
|--------|-----------------|
| **Visiteur** (touriste curieux, souvent sur mobile, parfois avec une connexion lente) | De belles scènes immersives, des pages qui s'ouvrent vite, un compteur EROOM compréhensible |
| **Jury du défi** | Constater que R1 à R4 tiennent sur **n'importe quel parcours**, avec des preuves chiffrées |
| **Équipe** | Ajouter un lieu (photo + texte) sans recalculer les poids à la main |

### 2.2 Besoins fonctionnels

| ID | Besoin | Statut |
|----|--------|--------|
| BF1 | Accueil + une page par lieu : scène 360°, nom, description de 1 à 2 lignes, région | ✅ 4 lieux + accueil |
| BF2 | Navigation libre (menu, précédent / suivant). La règle compare toujours à la page **réellement visitée juste avant** | ✅ |
| BF3 | Bandeau EROOM permanent (page, session, maximum autorisé, niveau, courbe) | ✅ |
| BF4 | Exploration à 360° : glisser (souris et doigt), pincer ou molette pour zoomer, flèches et touches +/− au clavier | ✅ |
| BF5 | Animation sur chaque page : balancement d'invitation de la caméra, sable en suspension (3D), titre animé, carte qui glisse | ✅ |
| BF6 | Choix automatique de la version la plus riche permise par le budget | ✅ |

### 2.3 Besoins non fonctionnels

| ID | Besoin | Réponse |
|----|--------|---------|
| BNF1 | Mesure fiable du poids, avec ou sans cache | Octets compressés de chaque ressource (`encodedBodySize`), avec la taille du manifeste en secours |
| BNF2 | Vérification automatique | `npm run build` simule tous les parcours et échoue en cas de violation ; `npm test` vérifie de vrais parcours dans Edge |
| BNF3 | Accessibilité (RGAA / WCAG AA) | Canvas focalisable avec `role="img"` et description, lien d'évitement, contrastes AA, `aria-live`, mouvement réduit |
| BNF4 | Vie privée | Aucun cookie, traceur, CDN ni police tierce. Suivi dans `sessionStorage` uniquement |
| BNF5 | Sobriété | Pas de framework. Le moteur léger ne dessine que lorsque la vue change. Animations arrêtées quand l'onglet est caché |
| BNF6 | Responsive et sans JavaScript | Mise en page fluide (téléphone, tablette, ordinateur, paysage bas). Champ de vision élargi en portrait. `<noscript>` avec l'image du seuil |

---

## 3. Points délicats et décisions

| Problème | Décision |
|----------|----------|
| Le visiteur arrive par **n'importe quelle page**, dans n'importe quel ordre | **Une seule URL par lieu.** Le HTML (« coquille », ≈ 7 Ko) ne contient pas l'image : un script choisit le niveau puis charge les ressources |
| **Cache du navigateur** : `transferSize = 0` | Poids de page = octets compressés de **toutes** ses ressources, que le cache serve ou non |
| Le visiteur quitte la page avant la fin du chargement | Une **estimation** (taille du manifeste) est enregistrée dès le choix du niveau, puis remplacée par la mesure |
| **Bouton retour** (cache de navigation, ou « bfcache ») | Sur `pageshow` avec `persisted`, on revérifie le budget. Si la page dépasse, elle est rechargée à un niveau plus léger |
| **F5** | Le rechargement compte comme une navigation : la page descend d'un niveau |
| **Nouvel onglet** | `sessionStorage` est propre à chaque onglet : nouvel onglet = nouvelle session. Le bouton « Nouvelle session » du bandeau le fait de façon explicite |
| **Favicon** demandé automatiquement | `<link rel="icon" href="data:,">` : aucune requête |
| Navigateur sans **AVIF** | Image WebP de secours (comptée dans le poids si elle est utilisée) |
| Pas de **WebGL** | Les versions Three.js sont écartées. Photo animée en CSS (effet Ken Burns) |

---

## 4. Le seuil : **12 Ko par page**

> 1 Ko = 1 000 octets, comme dans les DevTools. On compte les tailles **compressées** (gzip pour HTML et JS ; images AVIF telles quelles).

### 4.1 Pourquoi 12 Ko

| Élément au niveau seuil | Poids mesuré |
|-------------------------|--------------|
| Coquille HTML : CSS en ligne, moteur WebGL 360° (shader), bandeau EROOM, texte, menu | ≈ 7 Ko |
| Photo AVIF 240 px (qualité ajustée automatiquement pour rester ≤ 4,5 Ko) | 3 à 4,5 Ko |
| **Total mesuré dans le navigateur** | **10,3 à 11,6 Ko** |

- La page au seuil reste **une vraie scène 360°** (ciel, soleil, dunes, panorama photo), pas une page de texte.
- À 10 Ko, la photo deviendrait illisible. À 20 Ko et plus, la courbe EROOM s'arrêterait trop tôt.
- 12 Ko, c'est environ **200 fois moins** que la page web médiane (≈ 2,5 Mo).

### 4.2 Courbe EROOM mesurée (Edge via Playwright, parcours de 9 pages)

Budget de la page N = **max(12 Ko, ⅔ × poids réel de la page N‑1)**

| Page visitée | Poids mesuré | Budget | Moteur | Image |
|--------------|-------------:|-------:|--------|-------|
| Accueil | **265,7 Ko** | référence | **Three.js** | 940 px |
| Guelb er Richât | 169,8 Ko | 177,1 Ko | **Three.js** | 480 px |
| Chinguetti | 87,7 Ko | 113,2 Ko | WebGL léger | 760 px |
| Ben Amira | 40,7 Ko | 58,5 Ko | WebGL léger | 600 px |
| Nouakchott | 25,2 Ko | 27,2 Ko | WebGL léger | 380 px |
| Accueil | 14,6 Ko | 16,8 Ko | WebGL léger | 300 px |
| Guelb er Richât | 10,9 Ko | **12 Ko** | WebGL léger | 240 px |
| Chinguetti | 10,6 Ko | 12 Ko | WebGL léger | 240 px |
| Ben Amira | 10,3 Ko | 12 Ko | WebGL léger | 240 px |

Session totale : 636 Ko pour 9 pages. Le seuil est atteint en **6 changements de page**. Le build vérifie
aussi tous les parcours qui partent de chaque page.

### 4.3 Pourquoi la page 1 n'est pas gonflée

- **Même gabarit** et même code pour toutes les pages. La page 1 est simplement la version la plus riche,
  celle que le cahier des charges demande (vraie 3D Three.js).
- Three.js est **bundlé par esbuild avec la scène**, qui ne garde que les classes utilisées : ≈ 135 Ko au lieu de 420 Ko pour la bibliothèque complète.
- Photo AVIF de 940 px (sa résolution d'origine, sans agrandissement), aucune police web, aucun framework, aucun service tiers.
- 266 Ko, c'est environ **9 fois moins** que la page web médiane.

---

## 5. Architecture

```
  page.html (coquille ≈ 7 Ko : texte, CSS, moteur WebGL léger, bandeau, manifeste)
        │  lit sessionStorage → poids de la page précédente
        ▼
  budget = max(12 Ko, ⅔ × précédent)
        │  manifeste V = [[moteur, octets, image, …], …] (du plus lourd au plus léger)
        ▼
  version la plus riche telle que coquille + ressources ≤ budget
        ├── moteur 1 : import() scene3d-<empreinte>.js (Three.js inclus, ≈ 135 Ko) + image AVIF
        └── moteur 0 : shader plein écran en ligne (≈ 1,5 Ko) + image AVIF
        ▼
  mesure réelle (encodedBodySize) → sessionStorage → bandeau
```

**Mode riche (Three.js)** : ciel en dégradé avec halo solaire, dunes en relief (maillage de 220 × 220 cases)
éclairées par un soleil rasant et la lumière du ciel, rendu cinéma (tone mapping ACES), brume,
2 200 grains de sable portés par le vent, photo sur un panorama courbe aux bords fondus avec un reflet
de lumière qui glisse, léger mouvement de caméra (parallaxe).

**Mode léger (WebGL maison)** : un seul *fragment shader* calcule pour chaque pixel la direction du regard,
puis dessine le ciel, le soleil, des dunes procédurales jusqu'à l'horizon et la photo sur le même panorama courbe.
Le rendu à 360° est identique pour 100 fois moins d'octets. Il ne dessine que lorsque la vue change.

---

## 6. Le bandeau EROOM (R1)

```
EROOM  Page 85,6 Ko  Session 535,9 Ko · 3 p.  Max autorisé 116,2 Ko ✅  ╲__  C'est quoi ?
```

- Une estimation s'affiche d'abord, puis la **mesure réelle** une fois l'image et le moteur chargés.
- La mini-courbe montre les poids des dernières pages. « C'est quoi ? » explique EROOM et indique le rendu en cours (moteur et taille d'image).
- `aria-live="polite"`, contraste AA, chiffres à chasse fixe, adapté aux encoches d'écran (`safe-area-inset`).

---

## 7. Contenus

| Page | Région | Description affichée | Photo |
|------|--------|----------------------|-------|
| Accueil | — | Ksour millénaires, monolithes et côtes sauvages : explorez le pays à 360°, et regardez ce site s'alléger à chaque page. | Richât |
| Guelb er Richât, l'Œil de l'Afrique | Adrar | Une spirale géologique de 40 km de diamètre, visible depuis l'espace, qui s'ouvre au cœur du Sahara. | ✅ |
| Chinguetti | Adrar · UNESCO | Cité caravanière de pierre sèche, célèbre pour son minaret couronné et ses bibliothèques de manuscrits anciens. | ✅ |
| Monolithe de Ben Amira | Tiris Zemmour | L'un des plus grands monolithes du monde surgit de la plaine désertique et s'embrase au coucher du soleil. | ✅ |
| Port de pêche de Nouakchott | Nouakchott | Chaque soir, des centaines de pirogues multicolores reviennent sur la plage, dans un marché au poisson animé. | ✅ |
| Ouadane, Oasis de Terjit, Banc d'Arguin, Oualata | — | Textes prêts dans `content/lieux.json` | en attente de photo |

Les photos sont des **images d'illustration fournies par l'équipe**. Le site les présente comme telles
(pas comme des photos documentaires).

---

## 8. Stack

| Couche | Choix | Pourquoi |
|--------|-------|----------|
| Front | **HTML + CSS + JavaScript natif** | Pas de framework : React et R3F ajouteraient 40 à 100 Ko, plus que le seuil |
| 3D riche | **Three.js r187** (npm), bundlé avec la scène, **hébergé sur le site** | Seulement ce qu'on utilise. Pas de CDN tiers, donc une mesure honnête et pas de fuite de données |
| 3D légère | **WebGL 1 brut**, un shader en ligne | 1,5 Ko pour la même vue à 360°, compatible avec tous les mobiles |
| Build | **Node.js** : `scripts/build.mjs`, **esbuild** (bundle et minification), **sharp** (AVIF, WebP) | Variantes d'images, couleurs extraites des photos, manifestes de poids, vérification des parcours. Build complet en ≈ 11 s |
| Serveur de test | `scripts/serve.mjs` (gzip, cache) | Reproduit un hébergeur statique pour mesurer des poids réalistes |
| Tests | **Playwright** avec Edge (`tests/eroom.spec.mjs`) | Parcours réels sur ordinateur et mobile : règle des 2/3, retour arrière, F5, accessibilité, absence de défilement horizontal |
| Hébergement | Statique : GitHub Pages, Netlify, Cloudflare Pages | Aucun serveur applicatif |

---

## 9. Arborescence

```
numerique_essentiel/
├── README.md
├── content/
│   ├── lieux.json            # textes, régions, descriptions alternatives des images
│   └── photos/*.png          # photos sources
├── src/
│   ├── template.html         # gabarit unique
│   ├── style.css             # palette désert, responsive, animations (mis en ligne)
│   ├── eroom.js              # choix du niveau, mesure, bandeau, contrôles 360°, moteur WebGL léger (mis en ligne)
│   └── scene3d.js            # scène Three.js (mode riche), bundlée avec Three.js au build
├── scripts/
│   ├── build.mjs             # génère dist/ et vérifie la règle
│   └── serve.mjs             # serveur local avec gzip
├── tests/eroom.spec.mjs      # tests Playwright
├── playwright.config.mjs
├── package.json
└── dist/                     # généré, non versionné
```

---

## 10. Vérification (preuves pour le jury)

- [x] Bandeau visible sur toutes les pages (page, session, budget, ✅)
- [x] `npm run build` : chaque page peut descendre sous 12 Ko, et les parcours simulés depuis chaque page de départ ne violent pas la règle
- [x] `npm test` : 16 tests passent (ordinateur et mobile Pixel 7) : parcours « suivant », parcours aléatoires, retour arrière et F5, contenu, accessibilité, responsive
- [ ] Capture DevTools > Network de chaque étape
- [ ] EcoIndex et Lighthouse (accessibilité et performance) sur la page d'accueil et une page au seuil
- [ ] Test sur de vrais téléphones (iOS Safari, Android Chrome)
- [ ] Photos des 4 lieux restants

---

## 11. Risques

| Risque | Parade |
|--------|--------|
| Compression de l'hébergeur différente de celle du build (gzip 6) | Marge de 8 % sur la coquille. La mesure réelle s'affiche dans le bandeau |
| Photo très détaillée trop lourde au seuil | La qualité AVIF baisse automatiquement jusqu'à 4,5 Ko (`IMG_SEUIL`) |
| WebGL indisponible ou contexte perdu | Repli sur le moteur léger, puis sur l'image animée en CSS |
| Image floue au seuil (240 px) | C'est le compromis EROOM, assumé et expliqué dans « C'est quoi ? ». Champ de vision plus large en portrait |

---

## 12. Ressources

- Défi : https://www.nuitdelinfo.com/defis/01a21de4-098c-77c2-af32-483d7b169aa9
- Boavizta — EROOM : https://boavizta.org/eroom
- Three.js : https://threejs.org (licence MIT)
- EcoIndex : https://www.ecoindex.fr · RGESN · GreenIT.fr (115 bonnes pratiques)
- MDN — `PerformanceResourceTiming.encodedBodySize`
- UNESCO — Anciens ksour de Ouadane, Chinguetti, Tichitt et Oualata ; Parc national du Banc d'Arguin

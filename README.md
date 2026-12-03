# EROOM — Défi Nuit de l'Info 2026

> **Défi :** « Vous connaissez la loi de Moore ? découvrez EROOM !! »
> **Proposé par :** Numérique Essentiel (hub Université d'Angers) — thème **éco-conception**
> **Lien du défi :** https://www.nuitdelinfo.com/defis/01a21de4-098c-77c2-af32-483d7b169aa9
> **Référence :** https://boavizta.org/eroom

---

## 1. Comprendre le sujet

La **loi de Moore** dit que la puissance du matériel double régulièrement.
**EROOM** (Moore à l'envers) prend le contre-pied : en **optimisant le logiciel**, on peut
« doubler la puissance » sans changer de matériel.

Appliqué à notre site : **chaque page visitée doit être plus légère que la précédente.**

### Règles imposées

| # | Exigence | Comment on la respecte |
|---|----------|------------------------|
| 1 | Afficher en permanence le **poids total de la session** et le **poids de la page courante** | Bandeau / compteur fixe sur toutes les pages |
| 2 | Poids(page N) ≤ **2/3** × Poids(page N‑1), **ou** ≤ au seuil minimum | Contrôle automatique au chargement + tests |
| 3 | Fixer un **seuil minimum** de poids que les pages s'engagent à atteindre | Seuil choisi : **≈ 10 Ko** (à valider, voir §3) |
| 4 | La **première page ne doit pas être artificiellement gonflée** | Page 1 = page réaliste et utile, déjà éco-conçue |

---

## 2. Concept du site

Idée : un **parcours narratif** sur la sobriété numérique où le site « maigrit » sous les yeux
du visiteur. Chaque étape explique une technique d'optimisation… et l'applique à la page suivante.

| Étape | Contenu | Technique illustrée | Poids cible max |
|-------|---------|---------------------|-----------------|
| Page 1 — Accueil | Présentation EROOM, illustration, police web, un peu de JS | Référence « normale » mais propre | ~100 Ko |
| Page 2 — Images | Image compressée (AVIF/WebP), lazy-load | Optimisation des médias | ≤ 66 Ko |
| Page 3 — Typographies | Suppression de la police web → polices système | Fontes système | ≤ 44 Ko |
| Page 4 — JavaScript | Plus de framework, JS minimal | Vanilla JS / zéro dépendance | ≤ 29 Ko |
| Page 5 — CSS | CSS minifié, critique en ligne | Minification | ≤ 19 Ko |
| Page 6 — Images → SVG/emoji | Plus de bitmap | Vectoriel, texte | ≤ 13 Ko |
| Page 7+ — Texte pur | HTML sémantique seul | Sobriété maximale | ≤ **seuil** |

> Le parcours n'est pas forcément linéaire : la règle s'applique à **toute** navigation
> (la page N est comparée à la page réellement visitée juste avant).

---

## 3. Choix du seuil minimum

- **Proposition : 10 Ko** (HTML + CSS inline, sans image ni JS externe).
- Justification : une page texte sémantique bien écrite tient sous 10 Ko ; en dessous, on
  dégraderait le contenu ou l'accessibilité.
- Une fois le seuil atteint, toutes les pages suivantes doivent rester ≤ seuil.

---

## 4. Mécanique technique

### 4.1 Mesure du poids
- **Côté client** : `PerformanceObserver` / `performance.getEntriesByType('navigation' | 'resource')`
  → somme de `transferSize` (ou `encodedBodySize` si cache) pour obtenir le poids réel de la page.
- **Session** : cumul stocké dans `sessionStorage` (pas de cookie, pas de serveur, pas de tracking).

### 4.2 Respect de la règle des 2/3
Deux approches possibles (à trancher) :

1. **Pages statiques par niveau** (recommandé) : chaque page existe en plusieurs « versions »
   de plus en plus légères ; le lien suivant pointe vers la version dont le poids respecte
   `≤ 2/3 × poids précédent` ou `≤ seuil`.
2. **Rendu dynamique** : un petit serveur choisit quelles ressources servir en fonction du
   poids de la page précédente (paramètre d'URL ou en-tête).

Dans les deux cas, un **script de build** mesure le poids de chaque page générée et
**échoue** si une transition viole la règle.

### 4.3 Bandeau d'information (exigence 1)
```
🌱 Page actuelle : 28,4 Ko  |  Session : 241,7 Ko  |  Objectif : ≤ 29,3 Ko ✅
```
- Fixe, lisible, accessible (contraste AA, `aria-live="polite"`).
- Script de quelques centaines d'octets, inline.

### 4.4 Stack envisagée
- **HTML / CSS / JS vanilla** — aucun framework (cohérent avec le sujet).
- Générateur statique léger (ou script Node maison) pour produire les variantes.
- Hébergement statique (GitHub Pages / Netlify / serveur sobre).
- Compression **gzip/brotli** activée côté serveur.

---

## 5. Arborescence prévue

```
numerique_essentiel/
├── README.md
├── src/
│   ├── pages/          # contenu des étapes
│   ├── assets/         # images optimisées, svg
│   └── eroom.js        # mesure + bandeau (inline au build)
├── scripts/
│   ├── build.js        # génération des pages
│   └── check-weights.js# vérifie la règle des 2/3 et le seuil
└── dist/               # site généré
```

---

## 6. Planning (nuit du défi)

| Créneau | Tâche | Responsable |
|---------|-------|-------------|
| H0 – H1 | Lecture du sujet, choix du seuil, maquette du parcours | Toute l'équipe |
| H1 – H3 | Script de mesure + bandeau (session / page) | Dev JS |
| H1 – H4 | Rédaction du contenu des étapes | Contenu / design |
| H3 – H6 | Génération des pages et des variantes légères | Dev front |
| H6 – H7 | Script `check-weights` + tests de toutes les transitions | Dev outillage |
| H7 – H9 | Accessibilité (RGAA/WCAG), audit éco (EcoIndex, Lighthouse) | Toute l'équipe |
| H9 – H10 | Déploiement, vidéo/captures, rédaction du rendu | Toute l'équipe |

---

## 7. Vérification et preuves

- [ ] Bandeau visible sur **toutes** les pages (session + page courante)
- [ ] Chaque transition testée : poids(N) ≤ 2/3 × poids(N‑1) **ou** ≤ seuil
- [ ] Seuil documenté et justifié
- [ ] Page 1 réaliste (pas de ressource inutile ajoutée pour gonfler)
- [ ] Tableau des poids mesurés (DevTools > Network) joint au rendu
- [ ] Score EcoIndex / Lighthouse de chaque page
- [ ] Accessibilité : navigation clavier, contrastes, textes alternatifs

---

## 8. Bonus possibles

- Graphique de la courbe EROOM (poids par page) en SVG inline sur la dernière page.
- Équivalent CO₂ / énergie de la session (ordre de grandeur, sources Boavizta).
- Mode « sans JS » : le site reste utilisable si JavaScript est désactivé.
- Explication pédagogique à chaque étape de **ce qui a été retiré** et pourquoi.

---

## 9. Ressources

- Défi : https://www.nuitdelinfo.com/defis/01a21de4-098c-77c2-af32-483d7b169aa9
- Boavizta — EROOM : https://boavizta.org/eroom
- EcoIndex : https://www.ecoindex.fr
- Référentiel général d'écoconception de services numériques (RGESN)
- 115 bonnes pratiques d'éco-conception web (GreenIT.fr)

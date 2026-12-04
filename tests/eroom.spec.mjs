// Tests de bout en bout : la règle EROOM sur de vrais parcours, mesurée dans le navigateur.
//   npm run build && npm test
import { test, expect } from '@playwright/test';

const SEUIL = 12_000;
const PAGES = ['index', 'richat', 'chinguetti', 'ben-amira', 'nouakchott'];

// Attend la mesure réelle (le bandeau n'affiche plus « (est.) »)
async function mesuree(page) {
  await expect(page.locator('#ep')).not.toHaveText(/est\.|…/, { timeout: 60_000 });
}
const session = (page) => page.evaluate(() => JSON.parse(sessionStorage.eroom));

function verifieRegle(pages) {
  let prev = null;
  for (const p of pages) {
    const budget = prev === null ? Infinity : Math.max(SEUIL, Math.floor(prev * 2 / 3));
    expect(p.w, `${p.u} : ${p.w} o > budget ${budget} o`).toBeLessThanOrEqual(budget);
    prev = p.w;
  }
}

test('parcours en cliquant « suivant » : la règle tient et le seuil est atteint', async ({ page }) => {
  await page.goto('/index.html');
  await mesuree(page);
  for (let i = 0; i < 8; i++) {
    await page.locator('.pn a.n').click();
    await mesuree(page);
    await expect(page.locator('#ek')).toHaveText('✅');
  }
  const s = await session(page);
  expect(s.p).toHaveLength(9);
  verifieRegle(s.p);
  expect(s.p[0].m, 'la première page utilise Three.js').toBe(1);
  expect(s.p.at(-1).w).toBeLessThanOrEqual(SEUIL);
  expect(s.t).toBe(s.p.reduce((a, p) => a + p.w, 0));
});

test('parcours aléatoires (accès direct par URL)', async ({ page }) => {
  for (let r = 0; r < 3; r++) {
    await page.goto('/index.html');
    await page.evaluate(() => sessionStorage.clear());
    for (let i = 0; i < 7; i++) {
      await page.goto(`/${PAGES[Math.floor(Math.random() * PAGES.length)]}.html`);
      await mesuree(page);
    }
    verifieRegle((await session(page)).p);
  }
});

test('bouton retour et rechargement ne contournent pas la règle', async ({ page }) => {
  await page.goto('/index.html'); await mesuree(page);
  await page.goto('/richat.html'); await mesuree(page);
  await page.goto('/chinguetti.html'); await mesuree(page);
  await page.goBack(); await mesuree(page);
  await page.goBack(); await mesuree(page);
  await page.reload(); await mesuree(page);
  const s = await session(page);
  expect(s.p.length).toBeGreaterThanOrEqual(6);
  verifieRegle(s.p);
});

for (const slug of PAGES) {
  test(`${slug} : contenu, accessibilité, responsive`, async ({ page }) => {
    const erreurs = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await page.goto(`/${slug}.html`);
    await mesuree(page);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('.desc')).not.toBeEmpty();
    await expect(page.locator('#cv')).toHaveAttribute('aria-label', /.{20,}/);
    await expect(page.locator('body')).toHaveClass(/on/); // scène 3D active
    await expect(page.locator('.eroom')).toBeInViewport();
    await expect(page.locator('.card')).toBeInViewport({ ratio: 1 });
    const debord = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    expect(debord, 'pas de défilement horizontal').toBe(false);
    // la vue tourne au clavier
    await page.locator('#cv').focus();
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#hint')).toHaveClass(/off/);
    expect(erreurs).toEqual([]);
  });
}

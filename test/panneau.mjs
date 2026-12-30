import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright';

const chrome = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync);
const nav = await chromium.launch({ executablePath: chrome, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] });
const p = await nav.newPage({ viewport: { width: 412, height: 900 } });
p.setDefaultTimeout(8000);
const erreurs = [];
p.on('pageerror', (e) => erreurs.push(String(e)));
p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
let tache;
p.on('request', (r) => { if (r.method() === 'POST' && r.url().endsWith('/jobs')) tache = JSON.parse(r.postData()); });

const test = async (nom, f) => { await f(); console.log('ok  ', nom); };
const liste = (t) => p.locator('label', { hasText: t }).locator('select').first();
const onglet = async (t) => { await p.evaluate((t) => [...document.querySelectorAll('.tfr-tabs button')].find((b) => b.textContent.startsWith(t)).click(), t); await p.waitForTimeout(300); };
const ligne = (n) => p.locator('.tfr-row:not([hidden])', { has: p.locator('.tfr-name', { hasText: new RegExp(`^${n}$`) }) });
const choix = () => ligne('Style').locator('option').allTextContents();
const regler = async (cle, v) => {
  await p.fill('.tfr-top input', cle); await p.waitForTimeout(500);
  const i = p.locator('.tfr-row').first().locator('.tfr-ctl input');
  await i.fill(v); await i.press('Enter'); await p.waitForTimeout(300);
  return { valeur: await i.inputValue(), erreur: await p.locator('.tfr-row').first().locator('.tfr-err').textContent() };
};

try {
  await p.goto(process.env.URL, { waitUntil: 'networkidle' });
  const accueil = p.getByText('Juste moi (sans connexion)');
  if (await accueil.count()) { await accueil.click(); await p.waitForTimeout(1500); }
  await liste("Marque de l'imprimante").selectOption('Wanhao France'); await p.waitForTimeout(700);
  await liste('Imprimante (taille').selectOption({ label: 'D12 500 PRO M2 DIRECT 0.4 nozzle' }); await p.waitForTimeout(1200);
  await p.locator('input[type=file]').first().setInputFiles('.amont/trident/web/fixtures/test-cube.stl'); await p.waitForTimeout(1500);
  await p.evaluate(() => { document.querySelector('details.advanced-settings').open = true; });
  await p.waitForSelector('.tfr-row'); await p.waitForTimeout(1500);

  await test('les onglets sont là', async () => {
    const t = (await p.locator('.tfr-tabs button').allTextContents()).map((x) => x.replace(/\d+$/, ''));
    assert.deepEqual(t, ['Qualité', 'Résistance', 'Vitesse', 'Supports', 'Multi-matériaux', 'Autres', 'Filament', 'Imprimante', 'Divers', 'Modifiés']);
  });
  await test('titres des listes et exemples traduits', async () => {
    const anglais = await p.evaluate(() => [...[...document.querySelectorAll('optgroup')].map((g) => g.label), ...[...document.querySelectorAll('[placeholder]')].map((e) => e.placeholder)].filter((t) => /^(My materials|Built in|e\.g\.)/.test(t)));
    assert.deepEqual(anglais, []);
    // Vérifie aussi un groupe ajouté après coup
    assert.equal(await p.evaluate(async () => { const g = document.createElement('optgroup'); g.label = 'My materials'; const s = document.createElement('select'); s.append(g); document.querySelector('main').append(s); await new Promise((r) => setTimeout(r, 50)); const l = g.label; s.remove(); return l; }), 'Mes matériaux');
  });
  await test('support normal : styles et lignes', async () => {
    await onglet('Supports');
    await ligne('Activer les supports').locator('input').click(); await p.waitForTimeout(400);
    assert.deepEqual(await choix(), ['Défaut (Grille/Organique)', 'Grille', 'Ajusté']);
    assert.equal(await ligne('Chevauchement du seuil').count(), 1);
  });
  await test('support arbre : styles, retour au défaut, lignes', async () => {
    await ligne('Style').locator('select').selectOption('snug'); await p.waitForTimeout(300);
    await ligne('Type').locator('select').selectOption('tree(auto)'); await p.waitForTimeout(600);
    assert.deepEqual(await choix(), ['Défaut (Grille/Organique)', 'Arborescent Fin', 'Arborescent Fort', 'Arborescent Hybride', 'Organique']);
    assert.equal(await ligne('Style').locator('select').inputValue(), 'default');
    assert.equal(await ligne('Chevauchement du seuil').count(), 0);
  });
  await test('les menus restent lisibles sur petit écran', async () => {
    for (const largeur of [360, 412, 884]) {
      await p.setViewportSize({ width: largeur, height: 1260 }); await p.waitForTimeout(200);
      const b = await ligne('Style').locator('select').boundingBox();
      assert.ok(b.width >= 130, `menu de ${Math.round(b.width)} px en largeur ${largeur}`);
      if (process.env.CAPTURE) await p.locator('.tfr').screenshot({ path: `.test/menus-${largeur}.png` });
    }
    await p.setViewportSize({ width: 412, height: 900 });
  });
  await test('virgule acceptée, texte refusé', async () => {
    assert.equal((await regler('outer_wall_speed', '45,5')).valeur, '45.5');
    assert.match((await regler('outer_wall_speed', 'abc')).erreur, /refusée/);
    await regler('outer_wall_speed', '45,5');
  });
  await test('les valeurs partent au tranchage', async () => {
    await p.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Trancher').click());
    await p.waitForTimeout(1000);
    assert.equal(tache.setting_overrides.outer_wall_speed, '45.5');
    assert.equal(tache.setting_overrides.support_type, 'tree(auto)');
  });
  await test('reprendre les valeurs du profil', async () => {
    await p.locator('.tfr-banner button').click(); await p.waitForTimeout(800);
    assert.equal(await p.locator('.tfr-banner').isHidden(), true);
  });
  await test('pas de débordement sur téléphone, pas d’erreur', async () => {
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 412);
    assert.deepEqual(erreurs, []);
  });
} finally { await nav.close(); }

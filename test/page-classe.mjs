// Page de classe (390 px) : prix affiché, « Essayer avec ma leçon » ouvre directement la photo de leçon au bon niveau.
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)(process.env.PW || '/opt/node-tools/node_modules/playwright');
import { spawn } from 'child_process';
import assert from 'assert';
const srv = spawn('python3', ['-m', 'http.server', '8081'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const erreurs = []; p.on('pageerror', e => erreurs.push(String(e)));
await p.route('https://gc.zgo.at/**', r => r.abort());
try {
  await p.goto('http://localhost:8081/dictee-ce1.html');
  assert.ok(!(await p.textContent('body')).includes('€'), 'pas de prix sur la page de classe (consigne du 02/12/2026)');
  await p.click('#go-lecon');
  await p.waitForSelector('#ecran-photo:not([hidden])');
  assert.equal(await p.textContent('#photo-titre'), 'Ma leçon en photo');
  assert.equal(await p.getAttribute('#photo-niveaux .on', 'data-niv'), 'ce1');
  // quota épuisé : l'offre s'affiche au lieu de la photo
  await p.evaluate(() => localStorage.setItem('dictee.lecons', '3'));
  await p.goto('http://localhost:8081/dictee-ce1.html');
  await p.click('#go-lecon');
  await p.waitForSelector('#lien-achat');
  assert(await p.isVisible('#lien-achat'));
  // le bouton principal reste une dictée classique
  await p.goto('http://localhost:8081/dictee-ce1.html');
  await p.click('#go');
  await p.waitForSelector('#ecran-niveau:not([hidden])');
  assert.deepEqual(erreurs, []);
  console.log('page-classe OK');
} finally { await b.close(); srv.kill(); }

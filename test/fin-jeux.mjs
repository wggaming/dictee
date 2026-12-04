// Fin de dictée CE1 jusqu'au bout (voix simulée, temps d'écriture raccourci) : bloc « Pour continuer à t'entraîner en CE1 ».
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)(process.env.PW || '/opt/node-tools/node_modules/playwright');
import { spawn } from 'child_process';
import assert from 'assert';
const srv = spawn('python3', ['-m', 'http.server', '8097'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
const OUT = process.env.SHOTS || '/tmp/shots';
const b = await chromium.launch();
for (const width of [390, 768]) {
  const p = await b.newPage({ viewport: { width, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: width < 700 });
  const erreurs = []; p.on('pageerror', e => erreurs.push(String(e))); p.on('console', m => { if (m.type() === 'error') erreurs.push(m.text()); });
  await p.addInitScript(() => {
    class U { constructor(t) { this.text = t; } }
    const s = { speaking: false, paused: false, q: null, getVoices: () => [{ lang: 'fr-FR', name: 'Amélie', localService: true }], addEventListener() {},
      speak(u) { this.speaking = true; this.q = setTimeout(() => { this.speaking = false; u.onend && u.onend(); }, 60); },
      cancel() { clearTimeout(this.q); this.speaking = false; }, resume() {} };
    Object.defineProperty(window, 'speechSynthesis', { value: s }); window.SpeechSynthesisUtterance = U;
    // accélère les attentes de la dictée (pauses entre morceaux) : ×0,05
    const st = window.setTimeout; window.setTimeout = (f, d, ...a) => st(f, (d || 0) > 300 ? d * 0.05 : d, ...a);
  });
  await p.route('https://gc.zgo.at/**', r => r.abort());
  await p.route('**/ia', r => r.abort());
  await p.goto('http://localhost:8097/dictee-ce1.html');
  await p.click('#go');
  await p.waitForSelector('#ecran-niveau:not([hidden])');
  await p.locator('#liste-dictees .item').first().click();
  await p.click('#btn-go');
  await p.waitForSelector('#ecran-dictee:not([hidden])');
  await p.waitForSelector('#ecran-correction:not([hidden])', { timeout: 90000 }); // dictée lue jusqu'au bout, sans « J'ai fini »
  const q = await p.evaluate(() => window.__q);
  assert(q.includes('dictee-fin-ce1'), 'fin naturelle mesurée');
  assert(!q.includes('dictee-fin-anticipee'));
  assert(await p.isVisible('#suite-jeux'));
  assert.strictEqual(await p.textContent('#suite-titre'), 'Pour continuer à t\'entraîner en CE1');
  assert.strictEqual(await p.getAttribute('#suite-francais', 'href'), 'https://francais.wagramconseil.fr/francais-ce1.html?utm_source=dictee&utm_medium=fin&utm_campaign=ce1');
  assert.strictEqual(await p.getAttribute('#suite-maths', 'href'), 'https://maths.wagramconseil.fr/maths-ce1.html?utm_source=dictee&utm_medium=fin&utm_campaign=ce1');
  assert(!/€/.test(await p.textContent('#suite-jeux')), 'aucun prix');
  for (const id of ['#suite-francais', '#suite-maths']) { const bb = await p.locator(id).boundingBox(); assert(bb.height >= 44 && bb.width >= 44, id + ' cible ≥ 44 px'); }
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'pas de défilement horizontal');
  await p.screenshot({ path: `${OUT}/fin-jeux-${width}.png`, fullPage: true });
  await p.locator('#suite-jeux').screenshot({ path: `${OUT}/fin-jeux-bloc-${width}.png` });
  await p.route('https://*.wagramconseil.fr/**', r => r.fulfill({ body: 'ok' }));
  await p.click('#suite-maths');
  await p.waitForURL(/maths-ce1\.html/);
  // fin anticipée (CM2) : même bloc avec la classe de la dictée
  await p.goto('http://localhost:8097/?classe=cm2');
  await p.locator('#liste-dictees .item').first().click(); await p.click('#btn-go'); await p.click('#btn-fin');
  assert.strictEqual(await p.textContent('#suite-titre'), 'Pour continuer à t\'entraîner en CM2');
  await p.click('#suite-francais'); await p.waitForURL(/francais-cm2\.html\?utm_source=dictee&utm_medium=fin/);
  assert.deepStrictEqual(erreurs.filter(e => !/ERR_FAILED|net::|Failed to load resource/.test(e)), [], 'aucune erreur console');
  console.log(width, 'ok');
  await p.close();
}
await b.close(); srv.kill();

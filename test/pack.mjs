// Pack de Noël (téléphone 390 px) : carte d'accueil, formulaire, création du paiement, retour avec le code et le message Tables Express.
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)(process.env.PW || '/opt/node-tools/node_modules/playwright');
import { spawn } from 'child_process';
import assert from 'assert';
const srv = spawn('python3', ['-m', 'http.server', '8080'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' }); // sans service worker (voir parcours.mjs)
const erreurs = []; p.on('pageerror', e => erreurs.push(String(e)));
const envois = [];
await p.route('**/reglages.js', async r => { const res = await r.fetch(); let t = await res.text(); t = t.replace(/IA_URL = '[^']*'/, "IA_URL = 'http://localhost:8080/ia'").replace(/PACK_NOEL = false/, 'PACK_NOEL = true'); r.fulfill({ response: res, body: t }); });
await p.route('**/ia', async r => {
  const d = JSON.parse(r.request().postData()); envois.push(d);
  const rep = { acheter_pack: { url: 'http://localhost:8080/?achat=1', paiement: 'tr_pack1' }, retour: { code: 'DI-AABSC-G83E3', pack: true } }[d.action];
  r.fulfill({ contentType: 'application/json', body: JSON.stringify(rep) });
});
await p.route('https://gc.zgo.at/**', r => r.abort());
await p.goto('http://localhost:8080/');
// Prix discrets (02/12/2026) : pas de pack sur l'accueil, il apparaît dans l'offre à la fin des dictées offertes
assert(!(await p.isVisible('#carte-pack')), 'pas de pack sur l\'accueil');
await p.evaluate(() => localStorage.setItem('dictee.lecons', '3'));
await p.reload();
await p.click('#btn-lecon');
await p.waitForSelector('.zone-pack button');
assert(await p.isVisible('a[href*="pass-famille.html"]'), 'lien vers le Pass dans l\'offre');
await p.click('.zone-pack button');
await p.fill('#pack-nom', 'Jo'); await p.fill('#pack-mail', 'pas-un-mail');
await p.click('.zone-pack button[type=submit]');
assert(await p.isVisible('.zone-pack .alerte'), 'données invalides refusées');
assert.strictEqual(envois.length, 0);
await p.fill('#pack-nom', 'Jean Dupont'); await p.fill('#pack-mail', 'jean@exemple.fr');
await p.click('.zone-pack button[type=submit]');
await p.waitForSelector('.code-achat');
assert.deepStrictEqual(envois.map(e => e.action), ['acheter_pack', 'retour']);
assert.strictEqual(envois[0].nom, 'Jean Dupont'); assert.strictEqual(envois[0].mail, 'jean@exemple.fr');
assert.strictEqual(await p.textContent('.code-achat'), 'DI-AABSC-G83E3');
assert.match(await p.textContent('#achat-retour'), /Tables Express/);
assert.deepStrictEqual(erreurs, []);
await b.close(); srv.kill();
console.log('OK pack');

// Parcours complet sur téléphone (390 px) avec une voix simulée et un service IA simulé.
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)(process.env.PW || '/opt/node-tools/node_modules/playwright');
import { spawn } from 'child_process';
import assert from 'assert';
const srv = spawn('python3', ['-m', 'http.server', '8080'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
const OUT = process.env.SHOTS || '/tmp/shots';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, serviceWorkers: 'block' }); // sans service worker : sinon reglages.js vient du cache (sw.js) au retour de paiement et le faux service IA n'est plus utilisé
const erreurs = []; p.on('pageerror', e => erreurs.push(String(e))); p.on('console', m => { if (m.type() === 'error') erreurs.push(m.text()); });
const dits = [];
await p.exposeFunction('__dit', t => dits.push(t));
await p.addInitScript(() => {
  // voix simulée : chaque énoncé « dure » 120 ms
  class U { constructor(t) { this.text = t; } }
  const s = { speaking: false, paused: false, q: null, getVoices: () => [{ lang: 'fr-FR', name: 'Amélie', localService: true }], addEventListener() {},
    speak(u) { if (u.text.trim()) window.__dit(u.text); this.speaking = true; const me = this.q = setTimeout(() => { this.speaking = false; u.onend && u.onend(); }, 120); },
    cancel() { clearTimeout(this.q); this.speaking = false; }, resume() {} };
  Object.defineProperty(window, 'speechSynthesis', { value: s }); window.SpeechSynthesisUtterance = U;
});
await p.route('**/reglages.js', async r => { const res = await r.fetch(); let t = await res.text(); t = t.replace(/IA_URL = '[^']*'/, "IA_URL = 'http://localhost:8080/ia'"); r.fulfill({ response: res, body: t }); });
const appelsIA = []; let envoiRegles = null;
await p.route('**/ia', async r => {
  const d = JSON.parse(r.request().postData()); appelsIA.push(d.action); if (d.action === 'regles') envoiRegles = d;
  const rep = { code: { ok: true },
    lecon: { titre: 'Les noms en -al', regles: ['pluriel des noms en -al'], mots: ['cheval', 'journal'], texte: 'Au marché, les chevaux tirent une charrette. Le marchand lit les journaux du matin.' },
    corriger: { transcription: 'x', fautes: [{ ecrit: 'cheval', attendu: 'chevaux', regle: 'Les noms en -al font leur pluriel en -aux.' }] },
    acheter: { url: 'http://localhost:8080/?achat=1', paiement: 'tr_test123' },
    retour: { code: 'DI-AABSC-G83E3' },
    regles: { titre: 'Au parc', regles: ['x'], texte: 'Hier, nous sommes allés au parc. Les filles ont couru très vite et elles sont arrivées les premières.' },
    adapter: { titre: 'Sur mes erreurs', regles: ['-al / -aux'], texte: 'Les animaux du zoo mangent. Les chevaux galopent dans les prés.' } }[d.action];
  r.fulfill({ contentType: 'application/json', body: JSON.stringify(rep) });
});

await p.route('https://gc.zgo.at/**', r => r.abort()); // stats hors ligne : les événements restent dans window.__q
await p.goto('http://localhost:8080/');
await p.screenshot({ path: OUT + '/1-accueil.png', fullPage: true });
await p.click('.niv[data-niv="ce1"]');
assert(await p.isVisible('#ecran-niveau'));
assert.strictEqual(await p.locator('#liste-dictees .item').count(), 16); // 15 dictées + la dictée de Noël
await p.screenshot({ path: OUT + '/2-niveau.png' });
await p.locator('#liste-dictees .item').first().click();
await p.check('#opt-attente').catch(() => {}); await p.uncheck('#opt-attente').catch(() => {});
await p.click('#btn-go');
assert(await p.isVisible('#ecran-dictee'));
await p.waitForTimeout(150);
await p.screenshot({ path: OUT + '/3-ecoute.png' });
// passer l'écoute, puis écouter un morceau, pause, réécoute
await p.click('#btn-passer');
await p.waitForFunction(() => window.__dictee.dernierMorceau >= 0);
await p.click('#btn-play'); // pause
assert.strictEqual(await p.textContent('#play-txt'), 'Reprendre');
await p.screenshot({ path: OUT + '/4-pause.png' });
const avant = dits.length;
await p.click('#btn-morceau');
await p.waitForTimeout(80);
assert(dits.length > avant, 'le morceau est relu');
assert(/virgule|point|À toi/.test(dits.slice(-1)[0]) || dits.slice(-1)[0].length > 3);
await p.click('#btn-phrase');
await p.waitForTimeout(80);
// raccourcir le temps d'écriture pour le test
await p.evaluate(() => { window.__dictee.niveau = Object.assign({}, window.__dictee.niveau, { secMot: 0.01 }); });
await p.click('#btn-play').catch(() => {});
await p.waitForSelector('#ecran-correction:not([hidden])', { timeout: 30000 }).catch(async () => { await p.click('#btn-fin'); });
assert(await p.isVisible('#ecran-correction'));
const motsAffiches = await p.locator('#texte-correction .mot').count();
assert(motsAffiches > 15, 'texte affiché pour se corriger');
await p.locator('#texte-correction .mot').nth(3).click();
assert.match(await p.textContent('#score'), /1 mot à revoir/);
await p.screenshot({ path: OUT + '/5-correction.png', fullPage: true });
console.log('morceaux dits :', dits.filter(t => /virgule|point/.test(t)).slice(0, 4));

// achat : création du paiement, retour sur le site, code affiché
assert(await p.isVisible('#bloc-premium'));
assert((await p.evaluate(() => window.__q)).includes('dictee-offre-vue-correction'), 'offre payante mesurée');
const dictee = await p.evaluate(() => ({ d: window.__dictee.dictee, n: window.__dictee.niveau }));
await p.click('#lien-achat');
await p.waitForSelector('.code-achat');
assert.strictEqual(await p.textContent('.code-achat'), 'DI-AABSC-G83E3');
await p.screenshot({ path: OUT + '/5b-achat.png' });
assert.strictEqual(await p.evaluate(() => localStorage.getItem('dictee.code')), '"DI-AABSC-G83E3"');
await p.evaluate(() => localStorage.removeItem('dictee.code'));
// fonctions payantes : saisie du code, photo de la copie, dictée adaptée
await p.click('.niv[data-niv="ce1"]'); await p.locator('#liste-dictees .item').first().click(); await p.click('#btn-go'); await p.click('#btn-fin');
await p.fill('#saisie-code', 'DI-AABSC-G83E3'); await p.locator('#bloc-premium').screenshot({ path: OUT + '/premium.png' }); await p.click('#ok-code');
await p.waitForSelector('#premium-actions >> text=Photographier ma copie');
await p.click('#premium-actions >> text=Photographier ma copie');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
await p.setInputFiles('#photo-input', { name: 'copie.png', mimeType: 'image/png', buffer: png });
// la dictée adaptée se prépare toute seule pendant que l'enfant lit ses erreurs
await p.waitForSelector('#go-adaptee');
assert.match(await p.textContent('.note-chiffre'), /^9\/10$/); // CE1, 1 faute → 9/10
await p.waitForTimeout(1900);
await p.screenshot({ path: OUT + '/6-copie.png', fullPage: true });
// … et elle l'attend aussi sous le texte, une fois qu'il s'est corrigé lui-même
await p.click('#go-texte');
await p.waitForSelector('#ecran-correction:not([hidden])');
await p.waitForSelector('text=Faire la dictée sur mes erreurs');
await p.screenshot({ path: OUT + '/6b-correction-adaptee.png', fullPage: true });
await p.click('text=Faire la dictée sur mes erreurs');
await p.waitForSelector('#ecran-pret:not([hidden])');
assert.match(await p.evaluate(() => window.__dictee.dictee.x), /animaux/);
// avec un code, la fin de dictée propose d'abord la photo de la copie, avant le texte
await p.click('#btn-go'); await p.click('#btn-fin');
await p.waitForSelector('#ecran-fin:not([hidden])');
assert(!(await p.isVisible('#ecran-correction')), 'texte caché avant la photo');
await p.screenshot({ path: OUT + '/6c-fin-photo.png', fullPage: true });
await p.click('#btn-fin-seul');
await p.waitForSelector('#ecran-correction:not([hidden])');
// dictée depuis une leçon
await p.click('.brand');
assert(await p.isVisible('#bloc-lecon'));
await p.click('#btn-lecon');
await p.setInputFiles('#photo-input', { name: 'lecon.png', mimeType: 'image/png', buffer: png });
await p.waitForSelector('#go-lecon');
await p.screenshot({ path: OUT + '/7-lecon.png', fullPage: true });
await p.click('#go-lecon');
assert.match(await p.evaluate(() => window.__dictee.dictee.x), /chevaux/);
// dictée sur des règles choisies (une ou plusieurs), avec la difficulté en étoiles
await p.click('.brand');
await p.click('#btn-regles');
await p.click('#regles-niveaux .niv[data-niv="cm1"]');
assert(await p.isDisabled('#btn-regles-go'));
assert(!(await p.isVisible('text=Le passé simple')), 'le passé simple est une règle de CM2');
await p.click('.puce:has-text("Participe passé avec être")');
await p.click('.puce:has-text("Mots invariables")');
await p.click('#regles-etoiles [data-e="3"]');
await p.screenshot({ path: OUT + '/8-regles.png', fullPage: true });
await p.click('#btn-regles-go');
await p.waitForSelector('#go-regles');
await p.click('#go-regles');
assert.match(await p.evaluate(() => window.__dictee.dictee.x), /arrivées/);
assert.deepStrictEqual(appelsIA, ['acheter', 'retour', 'code', 'corriger', 'adapter', 'lecon', 'regles']);
assert.strictEqual(envoiRegles.etoiles, 3); assert.strictEqual(envoiRegles.regles.length, 2); assert.strictEqual(envoiRegles.niveau, 'CM1');
// étoiles sur les dictées d'une classe
await p.click('.brand'); await p.click('.niv[data-niv="ce2"]');
assert.match(await p.textContent('#liste-dictees'), /⭐⭐⭐/);
// page légale
await p.goto('http://localhost:8080/legal.html');
assert.match(await p.textContent('#cgv'), /6,99/);
// pas de défilement horizontal
for (const u of ['/', '/legal.html']) { await p.goto('http://localhost:8080' + u); assert(await p.evaluate(() => document.documentElement.scrollWidth <= 391), 'débordement ' + u); }
assert.deepStrictEqual(erreurs.filter(e => !/goatcounter|gc\.zgo|ERR_|Failed to load resource/.test(e)), []);
await b.close(); srv.kill();
console.log('OK parcours');

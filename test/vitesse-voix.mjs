// Vitesse de la voix (lente / normale / rapide) : appliquée, mémorisée, réglable pendant la dictée. iPhone et Android émulés, voix simulée.
import { createRequire } from 'module';
const { chromium, devices } = createRequire(import.meta.url)(process.env.PW || '/opt/node-tools/node_modules/playwright');
import { spawn } from 'child_process';
import assert from 'assert';
const srv = spawn('python3', ['-m', 'http.server', '8081'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
const OUT = process.env.SHOTS || '/tmp/shots';
const b = await chromium.launch();
try {
  for (const nom of ['iPhone 13', 'Pixel 7', 'iPhone SE']) {
    const ctx = await b.newContext({ ...devices[nom] });
    const p = await ctx.newPage();
    const erreurs = []; p.on('pageerror', e => erreurs.push(String(e)));
    const dits = []; await p.exposeFunction('__dit', (t, r) => dits.push({ t, r }));
    await p.addInitScript(() => {
      class U { constructor(t) { this.text = t; } }
      const s = { speaking: false, paused: false, q: null, getVoices: () => [{ lang: 'fr-FR', name: 'Amélie', localService: true }], addEventListener() {},
        speak(u) { if (u.text.trim()) window.__dit(u.text, u.rate); this.speaking = true; this.q = setTimeout(() => { this.speaking = false; u.onend && u.onend(); }, 400); },
        cancel() { clearTimeout(this.q); this.speaking = false; }, resume() {} };
      Object.defineProperty(window, 'speechSynthesis', { value: s }); window.SpeechSynthesisUtterance = U;
    });
    await p.goto('http://localhost:8081/');
    await p.locator('#niveaux > *').first().click();
    await p.locator('#btn-hasard').click();
    await p.locator('#vitesse-pret').waitFor();
    // défaut = Normale, et plus lent qu'avant (CP : 0,78 avant)
    assert.equal(await p.locator('input[name=voixv]:checked').getAttribute('value'), 'normale');
    await p.locator('#vitesse-pret label', { hasText: 'Lente' }).click();
    await p.waitForTimeout(100);
    assert.equal(dits.at(-1).r, Math.round(0.88 * 0.88 * 100) / 100, 'exemple lu en lent');
    await p.screenshot({ path: `${OUT}/vitesse-pret-${nom.replace(' ', '')}.png` });
    await p.locator('#btn-go').click();
    await p.waitForTimeout(150);
    assert.ok(dits.at(-1).r <= 0.85, 'dictée lue en lent : ' + dits.at(-1).r);
    assert.ok(await p.locator('#vitesse-dictee input[value=lente]').isChecked(), 'réglage repris sur l\'écran de dictée');
    // changement pendant la lecture : relit à la nouvelle vitesse
    const n = dits.length;
    await p.locator('#vitesse-dictee label', { hasText: 'Rapide' }).click();
    await p.waitForTimeout(100);
    assert.ok(dits.length > n && dits.at(-1).r > 0.95, 'relu en rapide : ' + JSON.stringify(dits.at(-1)));
    await p.screenshot({ path: `${OUT}/vitesse-dictee-${nom.replace(' ', '')}.png` });
    // mémorisé à la visite suivante
    await p.reload(); await p.waitForTimeout(200);
    assert.equal(await p.evaluate(() => localStorage.getItem('dictee.voix-vitesse')), '"rapide"');
    assert.ok(await p.locator('input[name=voixv][value=rapide]').isChecked());
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'pas de défilement horizontal');
    assert.deepEqual(erreurs, []);
    console.log(nom, 'OK', dits.map(d => d.r).join(' '));
    await ctx.close();
  }
  console.log('OK vitesse-voix');
} finally { await b.close(); srv.kill(); }

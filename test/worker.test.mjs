import assert from 'assert';
import { readFileSync } from 'fs';
// le Worker n'exporte que son gestionnaire : on charge le fichier en exposant ses fonctions internes
const src = readFileSync(new URL('../worker/worker.js', import.meta.url), 'utf8') + '\nexport { comparer, codeNumero, verifierCode, retour, acheterPack, acheterJeu, plafond, sauvegarde, compteur, sixGardee };';
const { comparer, codeNumero, verifierCode, retour, acheterPack, acheterJeu, plafond, sauvegarde, compteur, sixGardee, default: service } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const f = comparer('Les enfants ont planté des graines dans le jardin.', 'Les enfant on planter des graine dans le jardin');
assert.deepStrictEqual(f, [{ attendu: 'enfants', ecrit: 'enfant' }, { attendu: 'ont', ecrit: 'on' }, { attendu: 'planté', ecrit: 'planter' }, { attendu: 'graines', ecrit: 'graine' }]);
assert.deepStrictEqual(comparer('Le chat dort.', 'Le chat dort'), []);
assert.deepStrictEqual(comparer('Le petit chat dort.', 'Le chat dort'), [{ attendu: 'petit', ecrit: '' }]);
assert.deepStrictEqual(comparer('Il a chaud.', 'Il à chaud'), [{ attendu: 'a', ecrit: 'à' }]);
const c = await codeNumero('graine-test', 1);
assert(/^DI-[A-Z2-9]{5}-[A-Z2-9]{5}$/.test(c), c);
assert(await verifierCode(c, 'graine-test'));
assert(await verifierCode(c.toLowerCase().replace(/-/g, ' '), 'graine-test'));
assert(!(await verifierCode(c, 'autre-graine')));
assert(!(await verifierCode(c.slice(0, -1) + (c.endsWith('A') ? 'B' : 'A'), 'graine-test')));
assert.notStrictEqual(await codeNumero('graine-test', 2), c);
// pack de Noël : paiement Mollie simulé
const env = { SEED: 'graine-test', MOLLIE_KEY: 'test_x' };
let dernier = null, reponse = null;
globalThis.fetch = async (url, o) => { dernier = { url, body: o && o.body ? JSON.parse(o.body) : null }; return { ok: true, status: 200, json: async () => reponse }; };
reponse = { id: 'tr_PACK1', _links: { checkout: { href: 'https://www.mollie.com/checkout/x' } } };
assert.deepStrictEqual(await acheterPack(env, 'https://dictee.wagramconseil.fr', { nom: 'Jo', mail: 'a@b.fr' }), { erreur: 'donnees' });
assert.deepStrictEqual(await acheterPack(env, 'https://dictee.wagramconseil.fr', { nom: 'Jean Dupont', mail: 'pas-un-mail' }), { erreur: 'donnees' });
const ap = await acheterPack(env, 'https://dictee.wagramconseil.fr', { nom: 'Jean Dupont', mail: 'jean@exemple.fr' });
assert.deepStrictEqual(ap, { url: 'https://www.mollie.com/checkout/x', paiement: 'tr_PACK1' });
assert.strictEqual(dernier.body.amount.value, '9.99');
assert.strictEqual(dernier.body.metadata.app, 'tables-express');
assert.strictEqual(dernier.body.metadata.produit, 'pack');
assert.strictEqual(dernier.body.metadata.mail, 'jean@exemple.fr');
assert(dernier.body.webhookUrl.startsWith('https://script.google.com/macros/s/'));
reponse = { status: 'paid', amount: { value: '9.99' }, metadata: { produit: 'pack', app: 'tables-express' } };
const rp = await retour(env, 'tr_PACK1'); assert(/^DI-/.test(rp.code) && rp.pack === true, JSON.stringify(rp));
reponse = { status: 'paid', amount: { value: '4.99' }, metadata: { produit: 'pack' } };
assert.deepStrictEqual(await retour(env, 'tr_PACK1'), { erreur: 'non_paye' });
reponse = { status: 'paid', amount: { value: '6.99' }, metadata: { produit: 'dictee' } };
const rd = await retour(env, 'tr_PACK1'); assert(/^DI-/.test(rd.code) && rd.pack === false);
reponse = { status: 'paid', amount: { value: '6.99' }, metadata: { produit: 'pack' } };
assert.deepStrictEqual(await retour(env, 'tr_PACK1'), { erreur: 'non_paye' });
reponse = { status: 'open', amount: { value: '9.99' }, metadata: { produit: 'pack' } };
assert.deepStrictEqual(await retour(env, 'tr_PACK1'), { attente: true });

// jeux de geographie.wagramconseil.fr et Pass : codes à préfixe, paiements
const ge = await codeNumero('graine-test', 7, 'GE'), pa = await codeNumero('graine-test', 7, 'PA');
assert(/^GE-[A-Z0-9]{5}-[A-Z0-9]{5}$/.test(ge) && /^PA-/.test(pa));
assert.strictEqual(await verifierCode(ge, 'graine-test'), 'GE');
assert.strictEqual(await verifierCode(pa, 'graine-test'), 'PA');
assert.strictEqual(await verifierCode(c, 'graine-test'), 'DI');
assert.strictEqual(await verifierCode('GE' + ge.slice(2).replace(/^-?./, m => m), 'autre'), false);
assert.strictEqual(await verifierCode('FR' + ge.slice(2), 'graine-test'), false); // un code GE maquillé en FR est refusé
assert.notStrictEqual(ge.slice(3), (await codeNumero('graine-test', 7)).slice(3));
reponse = { id: 'tr_GEO1', _links: { checkout: { href: 'https://www.mollie.com/checkout/g' } } };
assert.deepStrictEqual(await acheterJeu(env, 'https://geographie.wagramconseil.fr', { produit: 'geo', page: '/france.html' }), { url: 'https://www.mollie.com/checkout/g', paiement: 'tr_GEO1', retour: 'https://geographie.wagramconseil.fr/france.html' });
assert.strictEqual(dernier.body.amount.value, '4.99');
assert.strictEqual(dernier.body.redirectUrl, 'https://geographie.wagramconseil.fr/france.html?achat=1');
assert(!dernier.body.webhookUrl && !dernier.body.metadata.app);
// page centrale du Pass (26/12/2026) : retour sur la même page, site de vente et provenance notés, valeurs inconnues ignorées
const cp = await acheterJeu(env, 'https://jeux.wagramconseil.fr', { produit: 'pass', page: '/', de: 'maths' });
assert.strictEqual(cp.retour, 'https://jeux.wagramconseil.fr/pass-famille.html'); assert.strictEqual(dernier.body.redirectUrl, cp.retour + '?achat=1');
assert.strictEqual(dernier.body.metadata.site, 'jeux'); assert.strictEqual(dernier.body.metadata.de, 'maths');
await acheterJeu(env, 'https://maths.wagramconseil.fr', { produit: 'pass', page: '/', de: '<b>' }); assert.strictEqual(dernier.body.metadata.site, 'maths'); assert(!('de' in dernier.body.metadata));
await acheterJeu(env, 'https://pirate.example', { produit: 'frise', page: '/../x' });
assert.strictEqual(dernier.body.redirectUrl, 'https://histoire.wagramconseil.fr/?achat=1'); // frise demandée d'ailleurs : retour sur le site histoire
await acheterJeu(env, 'https://histoire.wagramconseil.fr', { produit: 'frise', page: '/' });
assert.strictEqual(dernier.body.redirectUrl, 'https://histoire.wagramconseil.fr/?achat=1');
await acheterJeu(env, 'https://geographie.wagramconseil.fr.pirate.example', { produit: 'geo', page: '/' });
assert.strictEqual(dernier.body.redirectUrl, 'https://geographie.wagramconseil.fr/?achat=1');
assert.deepStrictEqual(await acheterJeu(env, 'https://geographie.wagramconseil.fr', { produit: 'pass', page: '/', nom: 'Jo', mail: 'a@b.fr' }), { erreur: 'donnees' }); // ancienne page : nom trop court
await acheterJeu(env, 'https://geographie.wagramconseil.fr', { produit: 'pass', page: '/frise.html', nom: 'Jean Dupont', mail: 'jean@exemple.fr' });
assert.strictEqual(dernier.body.amount.value, Date.now() < Date.parse('2027-01-04T00:00:00+01:00') ? '9.99' : '19.99'); // offre de Noël jusqu'au 3 janvier
assert.strictEqual(dernier.body.metadata.app, 'tables-express');
assert(dernier.body.webhookUrl.startsWith('https://script.google.com/macros/s/'));
assert.deepStrictEqual(await acheterJeu(env, 'https://geographie.wagramconseil.fr', { produit: 'gratuit' }), { erreur: 'donnees' });
reponse = { status: 'paid', amount: { value: '14.99' }, metadata: { produit: 'pass' } };
const rpa = await retour(env, 'tr_PASS1'); assert(/^PA-/.test(rpa.code) && rpa.produit === 'PA', JSON.stringify(rpa));
assert.strictEqual(await verifierCode(rpa.code, 'graine-test'), 'PA');
// un paiement Pass créé à l'ancien prix (14,99 €) avant le changement reste honoré, et le nouveau prix aussi
reponse = { status: 'paid', amount: { value: '19.99' }, metadata: { produit: 'pass' } };
assert(/^PA-/.test((await retour(env, 'tr_PASS2')).code));
// Pass classe 9,99 € : un préfixe par classe, vendu depuis les sites de matières, ouvre aussi les photos de Ma dictée
for (const [k, px] of [['classe_cp', 'CP'], ['classe_ce1', 'C1'], ['classe_ce2', 'C2'], ['classe_cm1', 'M1'], ['classe_cm2', 'M2']]) {
  reponse = { id: 'tr_n', _links: { checkout: { href: 'https://www.mollie.com/checkout/test' } } };
  await acheterJeu(env, 'https://francais.wagramconseil.fr', { produit: k, page: '/' });
  assert.strictEqual(dernier.body.amount.value, '9.99'); assert.strictEqual(dernier.body.redirectUrl, 'https://francais.wagramconseil.fr/?achat=1');
  assert(!dernier.body.webhookUrl, 'pas de code Tables Express avec le Pass classe');
  reponse = { status: 'paid', amount: { value: '9.99' }, metadata: { produit: k } };
  const rc = await retour(env, 'tr_C' + px); assert(rc.code.startsWith(px + '-') && rc.produit === px, JSON.stringify(rc));
  assert.strictEqual(await verifierCode(rc.code, 'graine-test'), px);
}
reponse = { status: 'paid', amount: { value: '4.99' }, metadata: { produit: 'classe_ce1' } };
assert.deepStrictEqual(await retour(env, 'tr_CX'), { erreur: 'non_paye' });
reponse = { status: 'paid', amount: { value: '4.99' }, metadata: { produit: 'frise' } };
assert(/^FR-/.test((await retour(env, 'tr_F1')).code));
reponse = { status: 'paid', amount: { value: '0.99' }, metadata: { produit: 'geo' } };
assert.deepStrictEqual(await retour(env, 'tr_G2'), { erreur: 'non_paye' });
reponse = { status: 'open', amount: { value: '4.99' }, metadata: { produit: 'geo' } };
assert.deepStrictEqual(await retour(env, 'tr_G3'), { attente: true });
// plafond de 3 appareils par code
const kvm = new Map(), envKV = { CODES: { get: async k => kvm.get(k) || null, put: async (k, v) => { kvm.set(k, v); } } };
assert(await plafond({}, c, 'appareil0001'));                 // sans KV : pas de plafond
for (const n of ['appareil0001', 'appareil0002', 'appareil0003']) assert(await plafond(envKV, c, n));
assert(await plafond(envKV, c, 'appareil0002'));              // appareil déjà connu
assert(await plafond(envKV, c.toLowerCase(), 'APPAREIL0001'));
assert(!(await plafond(envKV, c, 'appareil0004')));           // 4e appareil refusé
assert.strictEqual(JSON.parse(kvm.get('r:' + c.replace(/-/g, ''))).n, 1);
assert(await plafond(envKV, c, ''));                          // ancienne page sans identifiant : on laisse passer
kvm.set('b:' + pa.replace(/-/g, ''), '1'); assert(!(await plafond(envKV, pa, 'appareil0001'))); // code désactivé
assert(!(await plafond(envKV, 'XX-ABCDE-FGHJK', 'appareil0001', /^(TE|PA)[A-Z0-9]{10}$|^TE\d{4}[A-Z0-9]{5}$/)));
assert(await plafond(envKV, 'TE-ABCDE-FGHJK', 'appareil0001', /^(TE|PA)[A-Z0-9]{10}$|^TE\d{4}[A-Z0-9]{5}$/));
assert(await plafond(envKV, 'TE-0012-ABCDE', 'appareil0001', /^(TE|PA)[A-Z0-9]{10}$|^TE\d{4}[A-Z0-9]{5}$/));
// Pass 2 classes 16,99 € (22/12/2026) : un seul code, préfixe = la paire de classes
reponse = { id: 'tr_n', _links: { checkout: { href: 'https://www.mollie.com/checkout/test' } } };
await acheterJeu(env, 'https://maths.wagramconseil.fr', { produit: 'duo', classes: ['CM1', 'CP'], page: '/' });
assert.strictEqual(dernier.body.amount.value, '16.99'); assert.strictEqual(dernier.body.metadata.classes, 'CP+CM1'); assert(/^Pass CP et CM1 /.test(dernier.body.description)); assert(!dernier.body.webhookUrl);
for (const classes of [['CP', 'CP'], ['CP'], ['CP', '6E'], 'CP+CE1', undefined]) assert.deepStrictEqual(await acheterJeu(env, 'https://maths.wagramconseil.fr', { produit: 'duo', classes }), { erreur: 'donnees' });
reponse = { status: 'paid', amount: { value: '16.99' }, metadata: { produit: 'duo', classes: 'CP+CM1' } };
const rdu = await retour(env, 'tr_DUO'); assert(rdu.code.startsWith('DC-') && rdu.produit === 'DC', JSON.stringify(rdu));
assert.strictEqual(await verifierCode(rdu.code, 'graine-test'), 'DC');
reponse = { status: 'paid', amount: { value: '9.99' }, metadata: { produit: 'duo', classes: 'CP+CM1' } };
assert.deepStrictEqual(await retour(env, 'tr_DUO2'), { erreur: 'non_paye' });
// Pass famille sans nom : mail facultatif, reçu seulement s'il est saisi (le code PA ouvre aussi Tables Express)
reponse = { id: 'tr_n', _links: { checkout: { href: 'https://www.mollie.com/checkout/test' } } };
await acheterJeu(env, 'https://maths.wagramconseil.fr', { produit: 'pass', page: '/' });
assert.strictEqual(dernier.body.amount.value, Date.now() < Date.parse('2027-01-04T00:00:00+01:00') ? '9.99' : '19.99'); assert(!dernier.body.webhookUrl && !dernier.body.metadata.app);
await acheterJeu(env, 'https://maths.wagramconseil.fr', { produit: 'pass', page: '/', mail: 'a@b.fr' });
assert.strictEqual(dernier.body.metadata.recu, 'a@b.fr'); assert(!dernier.body.metadata.app && dernier.body.webhookUrl);
reponse = { status: 'paid', amount: { value: '9.99' }, metadata: { produit: 'pass', offre: 'noel' } };
assert((await retour(env, 'tr_NOEL')).code.startsWith('PA-'));
// 6e : un Pass famille acheté avant le 1er janvier 2027 la garde à vie, un Pass acheté après ne l'ouvre pas (24/12/2026)
{
  const kv = new Map(), e2 = { ...env, CODES: { get: async (k, t) => kv.has(k) ? (t === 'json' ? JSON.parse(kv.get(k)) : kv.get(k)) : null, put: async (k, v) => { kv.set(k, v); }, delete: async k => { kv.delete(k); } } }, vrai = Date.now;
  const paye = createdAt => ({ status: 'paid', createdAt, amount: { value: '9.99' }, metadata: { produit: 'pass', offre: 'noel' } });
  try {
    Date.now = () => Date.parse('2027-01-02T10:00:00+01:00');
    reponse = paye('2026-12-31T22:30:00+00:00'); const av = await retour(e2, 'tr_AVANT'); assert.strictEqual(av.six, true); assert(await sixGardee(e2, av.code));
    reponse = paye('2026-12-31T23:30:00+00:00'); const ap2 = await retour(e2, 'tr_APRES'); assert.strictEqual(ap2.six, false); assert(!(await sixGardee(e2, ap2.code)));
    assert(await sixGardee(e2, pa), 'un ancien code sans note garde la 6e');
    // codes de compte : au-delà de 40 codes inconnus par adresse et par jour, plus de réponse ; un compte qui existe ne compte pas, enregistrer reste possible
    const cache = new Map(); globalThis.caches = { default: { match: async u => cache.has(u) ? new Response(cache.get(u)) : undefined, put: async (u, r) => { cache.set(u, await r.text()); } } };
    const appel = async (d, ip = '1.1.1.1') => (await service.fetch(new Request('https://x.test/', { method: 'POST', headers: { 'CF-Connecting-IP': ip }, body: JSON.stringify(d) }), e2, { waitUntil() {} })).json();
    await appel({ action: 'sauver', cle: 'ABCD2345', site: 'maths', d: { a: '1' }, p: { wg_classe: 'CP', wg_hors_stats: '1' } });
    for (let i = 0; i < 60; i++) assert.strictEqual((await appel({ action: 'charger', cle: 'ABCD2345', site: 'maths' })).existe, true);
    assert.strictEqual((await appel({ action: 'charger', cle: 'ABCD2345' })).partage.d.wg_hors_stats, '1');
    /* 28/12 : les codes d'achat suivent le compte, on les additionne, et un envoi sans eux ne les efface pas */
    await appel({ action: 'sauver', cle: 'PASS2345', site: 'jeux', p: { wg_classe: 'CE1' }, pass: 'C1-ABCDE-FGHJK.<x>' });
    await appel({ action: 'sauver', cle: 'PASS2345', site: 'jeux', pass: 'PA-ABCDE-FGHJK.C1-ABCDE-FGHJK' });
    await appel({ action: 'sauver', cle: 'PASS2345', site: 'jeux', p: { wg_classe: 'CM1' } });
    const sp = (await appel({ action: 'charger', cle: 'PASS2345' })).partage;
    assert.strictEqual(sp.pass, 'C1-ABCDE-FGHJK.PA-ABCDE-FGHJK'); assert.strictEqual(sp.d.wg_classe, 'CM1');
    for (let i = 0; i < 40; i++) assert.strictEqual((await appel({ action: i % 2 ? 'charger' : 'effacer', cle: 'INCONNU' + (i % 9) })).existe, false);
    for (const action of ['charger', 'effacer', 'compte_mail']) assert.strictEqual((await appel({ action, cle: 'ABCD2345', mail: 'a@b.fr' })).erreur, 'limite', action);
    assert.strictEqual((await appel({ action: 'sauver', cle: 'ABCD2345', site: 'maths', d: { a: '2' } })).ok, true);
    assert.strictEqual((await appel({ action: 'charger', cle: 'ABCD2345' }, '2.2.2.2')).existe, true);
  } finally { Date.now = vrai; }
}
console.log('OK worker', c, ge, pa);

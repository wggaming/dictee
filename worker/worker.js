/**
 * Service IA de « Ma dictée » (dictee.wagramconseil.fr) : Cloudflare Worker, plan gratuit.
 * Modèle : Mistral Small 3.1 sur Workers AI (gratuit jusqu'à 10 000 neurones par jour ; au-delà, les appels échouent, rien n'est facturé).
 *
 * Réglages (Cloudflare > Workers > dictee-ia > Settings) :
 *   - Bindings : Workers AI, nom de variable AI
 *   - Variables and Secrets : SEED (secret) = graine des codes d'achat (fichier privé, jamais dans le dépôt)
 *   - Bindings : KV namespace, nom de variable CODES (plafond de 3 appareils par code ; sans lui, pas de plafond)
 *                             MOLLIE_KEY (secret) = clé API Mollie live_… (paiement du code à 6,99 €)
 *
 * Actions (POST JSON) :
 *   lecon    { image, niveau, code? }          -> { titre, regles, mots, texte }   (sans code : 3 par jour et par adresse IP)
 *   corriger { image, texte, niveau, code }    -> { transcription, fautes:[{ecrit, attendu, regle}] }
 *   adapter  { fautes, texte, niveau, code }   -> { titre, regles, texte }   (non compté dans la limite du jour)
 *   regles   { regles:[...], etoiles:1-3, niveau, code? } -> { titre, regles, texte }   (sans code : partage les 3 par jour de lecon)
 *   code     { code }                          -> { ok:true }
 *   acheter  {}                                -> { url, paiement }   (crée le paiement Mollie, retour sur le site avec ?achat=1)
 *   acheter_pack { nom, mail }                  -> { url, paiement }   (pack de Noël 9,99 € : même retour que acheter ; le code Tables Express part par mail)
 *   retour   { paiement }                      -> { code, pack, produit } si payé, { attente:true } si en cours, { erreur:'non_paye' } sinon
 *   verifier { code }                          -> { ok:true, produit:'DI'|'GE'|'FR'|'PA'|'MA'|'LF'|'AN'|'SC'|'CP'|'C1'|'C2'|'M1'|'M2'|'S6'|'DA'…'DL' }
 *   appareil { code, appareil }             -> { ok:true } ou { erreur:'appareils' }   (codes Tables Express TE-/PA- vérifiés par la page jeux.wagramconseil.fr : ici, seul le plafond d'appareils)
 *   Toute action avec un code accepte aussi « appareil » (identifiant aléatoire de l'appareil, cookie wg_appareil) : au plus 3 appareils par code (voir plafond()).
 *   sauver   { cle, site, d?, t?, p?, tp? }      -> { ok:true }   (sauvegarde du profil et de la progression, voir sauvegarde.js des sites : d = localStorage du site, p = cookies partagés)
 *   charger  { cle, site }                      -> { ok:true, existe, site:{t,d}|null, partage:{t,d}|null }
 *   effacer  { cle }                            -> { ok:true }   (supprime la sauvegarde en ligne)
 *   compte_mail  { cle, mail }                  -> { ok:true }   (mail du parent, facultatif : le script Google lui envoie le code du compte)
 *   compte_oubli { mail }                       -> { ok:true }   (renvoie par mail le ou les codes liés à cette adresse ; répond ok même si rien n'est trouvé)
 *   compte_info  { cle }                        -> { mail, prenoms }   (appelé par le script Google seulement, sans en-tête Origin)
 *   acheter_jeu { produit:'geo'|'frise'|'maths'|'francais'|'anglais'|'sciences'|'pass'|'classe_cp'|'classe_ce1'|'classe_ce2'|'classe_cm1'|'classe_cm2'|'classe_6e'|'duo', page, classes?:['CP','CM1'], mail?, de? } -> { url, paiement, retour }   (mail facultatif : reçu et code par mail)
 * Codes : DI = Ma dictée, GE = carte de France complète, FR = frise d'histoire, MA = maths, LF = français, AN = anglais, SC = sciences, PA = Pass famille 19,99 € (vaut pour tout, y compris les photos de Ma dictée), CP/C1/C2/M1/M2 = Pass classe 9,99 € (4 matières de la classe + photos de Ma dictée), DA à DL = Pass 2 classes 16,99 € (voir DUOS). MA, LF, AN, SC (matière seule à 4,99 €) ne sont plus vendus mais restent valables.
 */
const MODELE = '@cf/mistralai/mistral-small-3.1-24b-instruct';
const ORIGINES = ['https://dictee.wagramconseil.fr', 'http://dictee.wagramconseil.fr', 'https://geographie.wagramconseil.fr', 'http://geographie.wagramconseil.fr', 'https://histoire.wagramconseil.fr', 'http://histoire.wagramconseil.fr', 'https://maths.wagramconseil.fr', 'http://maths.wagramconseil.fr', 'https://francais.wagramconseil.fr', 'http://francais.wagramconseil.fr', 'https://anglais.wagramconseil.fr', 'http://anglais.wagramconseil.fr', 'https://sciences.wagramconseil.fr', 'http://sciences.wagramconseil.fr', 'https://jeux.wagramconseil.fr', 'http://jeux.wagramconseil.fr', 'http://localhost:8080', 'http://127.0.0.1:8080'];
// Jeux de geographie.wagramconseil.fr (carte de France complète) et histoire.wagramconseil.fr (frise d'histoire) et Pass tous jeux : paiement et codes gérés ici aussi.
const JEUX = { geo: { prix: '4.99', prefixe: 'GE', libelle: 'Carte de France complète : code à vie' }, frise: { prix: '4.99', prefixe: 'FR', libelle: 'Frise d\'histoire CM1-CM2 : code à vie' }, maths: { prix: '4.99', prefixe: 'MA', libelle: 'Maths en jeu CP-CM1, version complète : code à vie' }, francais: { prix: '4.99', prefixe: 'LF', libelle: 'Français en jeu CP-CM1, version complète : code à vie' }, anglais: { prix: '4.99', prefixe: 'AN', libelle: 'Anglais en jeu CP-CM1, version complète : code à vie' }, sciences: { prix: '4.99', prefixe: 'SC', libelle: 'Sciences en jeu CP-CM1, version complète : code à vie' }, pass: { prix: '19.99', noel: '9.99', anciens: ['14.99', '9.99'], prefixe: 'PA', libelle: 'Pass famille : tous les jeux, toutes les classes (dictée, Tables Express, géographie, histoire, maths, français, anglais, sciences), codes à vie' },
  // Pass classe (9,99 €) : maths, français, anglais et sciences d'une classe + photos de Ma dictée. Préfixe = classe (C2 prêt pour le CE2).
  classe_cp: { prix: '9.99', prefixe: 'CP', libelle: 'Pass classe CP : maths, français, anglais, sciences et photos de Ma dictée (code à vie)' },
  classe_ce1: { prix: '9.99', prefixe: 'C1', libelle: 'Pass classe CE1 : maths, français, anglais, sciences et photos de Ma dictée (code à vie)' },
  classe_ce2: { prix: '9.99', prefixe: 'C2', libelle: 'Pass classe CE2 : maths, français, anglais, sciences et photos de Ma dictée (code à vie)' },
  classe_cm1: { prix: '9.99', prefixe: 'M1', libelle: 'Pass classe CM1 : maths, français, anglais, sciences et photos de Ma dictée (code à vie)' },
  classe_cm2: { prix: '9.99', prefixe: 'M2', libelle: 'Pass classe CM2 : maths, français, anglais, sciences et photos de Ma dictée (code à vie)' },
  // Pass 6e (9,99 €, Matthieu 08/12/2026) : la 6e est vendue à part ; maths, français, anglais et sciences de 6e (pas de dictée en 6e).
  classe_6e: { prix: '9.99', prefixe: 'S6', libelle: 'Pass 6e : maths, français, anglais et sciences de 6e (code à vie)' },
  // Pass 2 classes (16,99 €, Matthieu 22/12/2026) : les 4 matières de deux classes au choix (CP à CM2) + photos de Ma dictée. Un seul code, dont le préfixe dit la paire.
  duo: { prix: '16.99', libelle: 'Pass 2 classes : maths, français, anglais, sciences et photos de Ma dictée (code à vie)' } };
// Offre de Noël (22/12/2026, Matthieu) : Pass famille à 9,99 € jusqu'à la fin des vacances scolaires (reprise le 4 janvier 2027). '9.99' reste dans « anciens » pour valider ces paiements après la fin.
const FIN_NOEL = Date.parse('2027-01-04T00:00:00+01:00');
const DUOS = { 'CP+CE1': 'DA', 'CP+CE2': 'DB', 'CP+CM1': 'DC', 'CP+CM2': 'DE', 'CE1+CE2': 'DF', 'CE1+CM1': 'DG', 'CE1+CM2': 'DH', 'CE2+CM1': 'DJ', 'CE2+CM2': 'DK', 'CM1+CM2': 'DL' };
const ORDRE = ['CP', 'CE1', 'CE2', 'CM1', 'CM2'];
/* « CM1 » et « CP » -> « CP+CM1 » si ce sont deux classes différentes du CP au CM2, sinon ''. */
function paire(l) {
  if (!Array.isArray(l) || l.length !== 2) return '';
  const p = l.map(String).sort((a, b) => ORDRE.indexOf(a) - ORDRE.indexOf(b)).join('+');
  return DUOS[p] ? p : '';
}
// Site de retour par produit (si l'achat ne vient pas d'un des sites de jeux)
const SITE_JEU = { geo: 'geographie', frise: 'histoire', maths: 'maths', francais: 'francais', anglais: 'anglais', sciences: 'sciences', pass: 'geographie', classe_cp: 'maths', classe_ce1: 'maths', classe_ce2: 'maths', classe_cm1: 'maths', classe_cm2: 'maths', classe_6e: 'maths', duo: 'maths' };
const PAGES_JEUX = ['/', '/france.html', '/frise.html', '/pass-famille.html'];
// Sites qui peuvent avoir amené l'acheteur sur la page centrale du Pass famille (26/12/2026) : gardé avec le paiement pour savoir quel site vend, sans rien sur la personne.
const PROVENANCES = ['jeux', 'dictee', 'geographie', 'histoire', 'maths', 'francais', 'anglais', 'sciences', 'direct', 'externe'];
const LIMITE_CODE_JOUR = 15;
const MAX_APPAREILS = 3; // plafond d'appareils par code (décision de Matthieu, 02/12/2026)
const MAX_APPAREILS_HOPITAL = 150; // codes offerts à un hôpital (clé KV h:<code>), sauf « max » précisé dans la clé
const LIMITE_GRATUIT_JOUR = 3;
const MAX_ESSAIS = 40; // codes de compte inconnus par adresse IP et par jour (une classe entière qui crée ses comptes passe)
const LONGUEUR = { CP: '15 à 25', CE1: '25 à 40', CE2: '35 à 55', CM1: '50 à 70', CM2: '60 à 90' };
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PRIX = '6.99';
const PRIX_PACK = '9.99'; // pack de Noël : Ma dictée + Tables Express (un seul paiement, deux codes)
// Le code Tables Express est envoyé par mail par le script Google de jeux.wagramconseil.fr (automatisation/envoi-code.gs du dépôt tables-express) : il traite tout paiement payé dont metadata.app = 'tables-express'.
const TABLES_WEBHOOK = 'https://script.google.com/macros/s/AKfycbzhXyh__fb8u1AZ0g0B1362XseuyOm6aDYrBoh9mmRgH03n1vYSqt8z45d8Ad5KK7nZrw/exec';
const SITE = 'https://dictee.wagramconseil.fr';

export default {
  async fetch(req, env, ctx) {
    const origine = req.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ORIGINES.includes(origine) ? origine : ORIGINES[0],
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Vary': 'Origin'
    };
    const rep = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST') return rep({ ok: true, service: 'dictee-ia' });
    let d;
    try { d = await req.json(); } catch (e) { return rep({ erreur: 'serveur' }, 400); }
    try {
      if (['sauver', 'charger', 'effacer', 'compte_mail', 'compte_oubli', 'compte_info'].includes(d.action)) {
        /* 24/12/2026 : un code de compte ne se devine pas à force d'essais. Seuls les codes inconnus sont comptés, par adresse IP et par jour (compteur en cache, rien de gardé) ;
           au-delà, on ne répond plus aux demandes qui diraient si un code existe. Enregistrer sa progression reste toujours possible. */
        const essais = 'essai:' + (req.headers.get('CF-Connecting-IP') || 'x'), devine = d.action !== 'sauver' && d.action !== 'compte_info';
        if (devine && await compteur(essais) >= MAX_ESSAIS) return rep({ erreur: 'limite' });
        const r = await (/^compte_/.test(d.action) ? compteMail(env, d, ctx, origine) : sauvegarde(env, d));
        if (devine && (r.existe === false || r.erreur === 'cle')) await compteur(essais, true);
        return rep(r);
      }
      const niveau = LONGUEUR[d.niveau] ? d.niveau : 'CE2';
      const prefixe = d.code ? await verifierCode(d.code, env.SEED) : false;
      if (d.action === 'appareil') return rep(await plafond(env, d.code, d.appareil, /^(TE|PA)[A-Z0-9]{10}$|^TE\d{4}[A-Z0-9]{5}$/) ? { ok: true } : { erreur: 'appareils' });
      if (d.code && !prefixe) return rep({ erreur: 'code' });
      if (d.code && !(await plafond(env, d.code, d.appareil))) return rep({ erreur: 'appareils' });
      if (d.action === 'verifier') return rep(prefixe ? Object.assign({ ok: true, produit: prefixe }, prefixe === 'PA' ? { six: await sixGardee(env, d.code) } : {}) : { erreur: 'code' });
      const codeOk = ['DI', 'PA', 'CP', 'C1', 'C2', 'M1', 'M2'].concat(Object.values(DUOS)).includes(prefixe); // Pass famille et Pass classe ouvrent les photos ; les codes d'un seul jeu non
      if (d.code && !codeOk) return rep({ erreur: 'code' });
      if (d.action === 'code') return rep({ ok: true });
      if (d.action === 'acheter_jeu') return rep(await acheterJeu(env, origine, d));
      if (d.action === 'acheter') return rep(await acheter(env, ORIGINES.includes(origine) ? origine : SITE));
      if (d.action === 'acheter_pack') return rep(await acheterPack(env, ORIGINES.includes(origine) ? origine : SITE, d));
      if (d.action === 'retour') return rep(await retour(env, String(d.paiement || '')));

      // limites quotidiennes (approximatives : compteur en cache par centre de données)
      const ip = req.headers.get('CF-Connecting-IP') || 'x';
      const cle = codeOk ? 'c:' + d.code : 'ip:' + ip;
      if (d.action !== 'lecon' && d.action !== 'regles' && !codeOk) return rep({ erreur: 'code_requis' });
      const n = await compteur(cle);
      if (n >= (codeOk ? LIMITE_CODE_JOUR : LIMITE_GRATUIT_JOUR)) return rep({ erreur: 'limite' });

      let out;
      if (d.action === 'lecon') out = await lecon(env, d.image, niveau);
      else if (d.action === 'corriger') out = await corriger(env, d.image, String(d.texte || ''), niveau);
      else if (d.action === 'adapter') out = await adapter(env, d.fautes || [], String(d.texte || ''), niveau);
      else if (d.action === 'regles') out = await regles(env, d.regles, niveau, d.etoiles);
      else return rep({ erreur: 'serveur' }, 400);
      if (!out.erreur && d.action !== 'adapter') ctx.waitUntil(compteur(cle, true)); // la dictée adaptée suit chaque photo : elle n'est pas comptée en plus
      return rep(out);
    } catch (e) {
      const m = String(e && e.message || e);
      if (/neuron|quota|limit|capacity|4006|3036/i.test(m)) return rep({ erreur: 'quota' });
      return rep({ erreur: 'serveur', detail: m.slice(0, 200) });
    }
  }
};

/* ---------- Sauvegarde du profil et de la progression (11/12/2026) ----------
   Stockage KV CODES : s:<CODE> = cookies partagés (prénoms, enfant qui joue, classe, voix, série), s:<CODE>:<site> = localStorage du site.
   CODE = 8 caractères (alphabet sans I, L, O, 0, 1), tiré au hasard par la page. Aucune adresse IP ; mail du parent seulement s'il le donne (voir compteMail). Effacé 400 jours après la dernière écriture.
   Les codes d'achat n'y sont jamais (la page les retire). Plan gratuit KV : 1 000 écritures par jour ; la page n'écrit qu'en cas de changement, au plus toutes les 10 minutes et en quittant la page. */
const SAUVE_CLE = /^[A-Z0-9]{6,12}$/; // 8 caractères tirés au hasard par la page, ou code choisi créé par l'éditeur
const SAUVE_SITES = ['jeux', 'dictee', 'geographie', 'histoire', 'maths', 'francais', 'anglais', 'sciences', 'localhost'];
const SAUVE_PARTAGE = ['wg_enfants', 'wg_enfant', 'wg_classe', 'wg_maitre', 'wg_serie', 'wg_sans_prenom', 'wg_enfants_x', 'wg_hors_stats']; // wg_enfants_x = profils supprimés (11/12) ; wg_hors_stats = appareils de l'éditeur, non comptés (24/12)
const SAUVE_DUREE = 400 * 86400;
const SAUVE_MAX = 300000;
async function sauvegarde(env, d) {
  const kv = env.CODES;
  if (!kv) return { erreur: 'serveur' };
  const cle = String(d.cle || '');
  if (!SAUVE_CLE.test(cle)) return { erreur: 'cle' };
  const site = SAUVE_SITES.includes(d.site) ? d.site : '';
  if (d.action === 'charger') {
    const [partage, s] = await Promise.all([kv.get('s:' + cle, 'json'), site ? kv.get('s:' + cle + ':' + site, 'json') : null]);
    const mail = partage && partage.mail ? masquer(partage.mail) : '';
    if (partage) delete partage.mail;
    return { ok: true, existe: !!partage, partage: partage || null, site: s || null, mail };
  }
  if (d.action === 'effacer') {
    const partage = await kv.get('s:' + cle, 'json');
    if (!partage) return { ok: true, existe: false };
    if (partage.mail) await lierMail(kv, partage.mail, cle, false);
    await Promise.all([kv.delete('s:' + cle)].concat(SAUVE_SITES.map(x => kv.delete('s:' + cle + ':' + x))));
    return { ok: true };
  }
  const ecritures = [], t = x => Math.min(Number(x) || Date.now(), Date.now() + 864e5);
  if (d.d && typeof d.d === 'object' && site) {
    const o = {};
    Object.keys(d.d).slice(0, 2000).forEach(k => { if (typeof d.d[k] === 'string' && k.length <= 200) o[k] = d.d[k]; });
    const v = JSON.stringify({ t: t(d.t), d: o });
    if (v.length > SAUVE_MAX) return { erreur: 'taille' };
    ecritures.push(kv.put('s:' + cle + ':' + site, v, { expirationTtl: SAUVE_DUREE }));
  }
  if (d.p && typeof d.p === 'object') {
    const o = {};
    SAUVE_PARTAGE.forEach(k => { if (typeof d.p[k] === 'string') o[k] = d.p[k].slice(0, 600); });
    const avant = await kv.get('s:' + cle, 'json'); // garder le mail du parent, que la page n'envoie pas
    /* profils supprimés : on additionne (un appareil pas encore à jour ne doit pas les faire revenir), et on les retire des prénoms */
    const ok = x => /^p[a-z0-9]{1,15}$/.test(x) && x !== 'p1';
    const x = [...new Set([...String(avant && avant.d && avant.d.wg_enfants_x || '').split('.'), ...String(o.wg_enfants_x || '').split('.')].filter(ok))].slice(0, 20);
    if (x.length) {
      o.wg_enfants_x = x.join('.');
      if (o.wg_enfants) o.wg_enfants = o.wg_enfants.split('|').filter(e => !x.includes(e.split('~')[0])).join('|');
      if (x.includes(o.wg_enfant)) o.wg_enfant = 'p1';
    }
    ecritures.push(kv.put('s:' + cle, JSON.stringify(Object.assign({ t: t(d.tp), d: o }, avant && avant.mail ? { mail: avant.mail } : {})), { expirationTtl: SAUVE_DUREE }));
  }
  await Promise.all(ecritures);
  return { ok: true };
}

/* ---------- Mail du parent pour le compte (11/12/2026, Matthieu : « code + mail du parent facultatif ») ----------
   Le mail est gardé dans s:<CODE> (champ mail) et dans l'index m:<empreinte du mail> = liste des codes (5 au plus), pour « code perdu ».
   L'envoi passe par le script Google (TABLES_WEBHOOK, action compte) qui rappelle compte_info : personne ne peut lui faire écrire à une adresse non enregistrée ici.
   Au plus 3 mails par adresse et par jour. */
const MAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function masquer(m) { const [a, b] = String(m).split('@'); return a.slice(0, 1) + '•••@' + b; }
async function empreinteMail(m) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('wg-compte:' + m)); return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 32); }
async function lierMail(kv, mail, cle, ajouter) {
  const k = 'm:' + await empreinteMail(mail), l = (await kv.get(k, 'json')) || [];
  const n = l.filter(x => x !== cle); if (ajouter) n.unshift(cle);
  if (n.length) await kv.put(k, JSON.stringify(n.slice(0, 5)), { expirationTtl: SAUVE_DUREE }); else await kv.delete(k);
}
async function quotaMail(kv, mail) {
  const k = 'mq:' + await empreinteMail(mail) + ':' + new Date().toISOString().slice(0, 10), n = +(await kv.get(k)) || 0;
  if (n >= 3) return false;
  await kv.put(k, String(n + 1), { expirationTtl: 2 * 86400 }); return true;
}
async function envoyerCompte(cle) {
  await fetch(TABLES_WEBHOOK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'compte', cle }) });
}
async function compteMail(env, d, ctx, origine) {
  const kv = env.CODES;
  if (!kv) return { erreur: 'serveur' };
  const mail = String(d.mail || '').trim().toLowerCase().slice(0, 200);
  if (d.action === 'compte_oubli') {
    if (!MAIL_OK.test(mail)) return { erreur: 'mail' };
    const l = (await kv.get('m:' + await empreinteMail(mail), 'json')) || [];
    if (l.length && await quotaMail(kv, mail)) ctx.waitUntil(Promise.all(l.slice(0, 3).map(envoyerCompte)));
    return { ok: true };
  }
  const cle = String(d.cle || '');
  if (!SAUVE_CLE.test(cle)) return { erreur: 'cle' };
  const partage = await kv.get('s:' + cle, 'json');
  if (d.action === 'compte_info') {
    if (origine) return { erreur: 'serveur' }; // jamais depuis une page
    if (!partage || !partage.mail) return { erreur: 'cle' };
    const prenoms = String(partage.d && partage.d.wg_enfants || '').split('|').map(x => (x.split('~')[1] || '').trim()).filter(x => x && x !== 'Moi');
    return { ok: true, mail: partage.mail, prenoms };
  }
  if (!partage) return { erreur: 'cle' };
  if (!MAIL_OK.test(mail)) return { erreur: 'mail' };
  if (!(await quotaMail(kv, mail))) return { erreur: 'limite' };
  if (partage.mail && partage.mail !== mail) await lierMail(kv, partage.mail, cle, false);
  partage.mail = mail;
  await kv.put('s:' + cle, JSON.stringify(partage), { expirationTtl: SAUVE_DUREE });
  await lierMail(kv, mail, cle, true);
  ctx.waitUntil(envoyerCompte(cle));
  return { ok: true, mail: masquer(mail) };
}

/* ---------- Codes d'achat : DI-XXXXX-XXXXX = n° (3 car.) + signature HMAC (7 car.) ---------- */
async function hmac(seed, msg) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(seed), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg)));
}
async function codeNumero(seed, i, prefixe = 'DI') {
  const num = [Math.floor(i / 1024) % 32, Math.floor(i / 32) % 32, i % 32].map(x => ALPHA[x]).join('');
  const sig = await hmac(seed, prefixe + ':' + i);
  let s = num; for (let j = 0; j < 7; j++) s += ALPHA[sig[j] & 31];
  return prefixe + '-' + s.slice(0, 5) + '-' + s.slice(5);
}
/* Rend le préfixe du code ('DI', 'GE', 'FR', 'MA', 'LF', 'AN', 'SC' ou 'PA') s'il est authentique, sinon false. */
async function verifierCode(code, seed) {
  if (!seed) return false;
  const c = String(code).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!/^(DI|GE|FR|PA|MA|LF|AN|SC|CP|C1|C2|M1|M2|S6|DA|DB|DC|DE|DF|DG|DH|DJ|DK|DL)[A-Z0-9]{10}$/.test(c)) return false;
  const prefixe = c.slice(0, 2);
  const v = c.slice(2, 5).split('').map(x => ALPHA.indexOf(x));
  if (v.some(x => x < 0)) return false;
  const i = v[0] * 1024 + v[1] * 32 + v[2];
  return (await codeNumero(seed, i, prefixe)).replace(/-/g, '') === c ? prefixe : false;
}

/* ---------- Plafond d'appareils par code (KV CODES) ----------
   a:<code> = liste des appareils (au plus MAX_APPAREILS) ; r:<code> = refus au-delà du plafond (date, nombre) ;
   b:<code> = code désactivé à la main (ajouter la clé dans le KV, valeur libre).
   h:<code> = code offert à un hôpital : plafond MAX_APPAREILS_HOPITAL (ou « max ») et expiration « fin » (refusé après cette date).
   Sans KV ou sans identifiant d'appareil (ancienne page en cache), on laisse passer. Les codes vendus avant le 02/12 partent de 0 appareil. */
async function plafond(env, code, appareil, format) {
  const c = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (format && !format.test(c)) return false;
  const kv = env.CODES, a = String(appareil || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 40);
  if (!kv || !c) return true;
  if (await kv.get('b:' + c)) return false;
  // Code « hôpital » (jeux offerts aux enfants hospitalisés, décision de Matthieu 06/12/2026) : clé h:<code> = {"etab":"…","max":150,"fin":"AAAA-MM-JJ"}
  const h = JSON.parse(await kv.get('h:' + c) || 'null');
  if (h && h.fin && new Date() > new Date(h.fin + 'T23:59:59Z')) return false;
  const max = h ? (Number(h.max) || MAX_APPAREILS_HOPITAL) : MAX_APPAREILS;
  if (a.length < 8) return true;
  const liste = JSON.parse(await kv.get('a:' + c) || '[]');
  if (liste.includes(a)) return true;
  if (liste.length < max) { liste.push(a); await kv.put('a:' + c, JSON.stringify(liste)); return true; }
  const r = JSON.parse(await kv.get('r:' + c) || '{"n":0}');
  await kv.put('r:' + c, JSON.stringify({ n: r.n + 1, premier: r.premier || new Date().toISOString(), dernier: new Date().toISOString() }));
  return false;
}

/* ---------- Paiement Mollie : le code est rendu directement au retour sur le site ---------- */
async function mollie(env, method, path, body) {
  const r = await fetch('https://api.mollie.com/v2/' + path, { method, headers: { Authorization: 'Bearer ' + env.MOLLIE_KEY, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json();
  if (!r.ok) throw new Error('Mollie ' + r.status + ' ' + (d.detail || ''));
  return d;
}
async function acheter(env, site) {
  const p = await mollie(env, 'POST', 'payments', { amount: { currency: 'EUR', value: PRIX }, description: 'Ma dictée : code à vie (photos et corrections)', redirectUrl: site + '/?achat=1', metadata: { produit: 'dictee' } });
  return { url: p._links.checkout.href, paiement: p.id };
}
async function acheterPack(env, site, d) {
  const nom = String(d.nom || '').trim().slice(0, 100), mail = String(d.mail || '').trim().slice(0, 200);
  if (nom.length < 3 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) return { erreur: 'donnees' };
  const p = await mollie(env, 'POST', 'payments', { amount: { currency: 'EUR', value: PRIX_PACK }, description: 'Pack de Noël : Ma dictée + Tables Express (codes à vie)', redirectUrl: site + '/?achat=1', webhookUrl: TABLES_WEBHOOK, locale: 'fr_FR', metadata: { produit: 'pack', app: 'tables-express', nom, mail } });
  return { url: p._links.checkout.href, paiement: p.id };
}
async function acheterJeu(env, origine, d) {
  const jeu = JEUX[d.produit];
  if (!jeu) return { erreur: 'donnees' };
  const site = /^https?:\/\/(geographie|histoire|maths|francais|anglais|sciences|jeux)\.wagramconseil\.fr$/.test(origine) || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origine) ? origine : 'https://' + SITE_JEU[d.produit] + '.wagramconseil.fr';
  /* Sur jeux.wagramconseil.fr, seule la page du Pass famille sait afficher le code au retour. */
  const page = /\/\/jeux\./.test(site) ? '/pass-famille.html' : PAGES_JEUX.includes(d.page) ? d.page : '/';
  const vente = (origine.match(/^https?:\/\/([a-z]+)\.wagramconseil\.fr$/) || [])[1] || '';
  const corps = { amount: { currency: 'EUR', value: jeu.prix }, description: jeu.libelle, redirectUrl: site + page + '?achat=1', locale: 'fr_FR', metadata: { produit: d.produit } };
  if (vente) corps.metadata.site = vente;
  if (PROVENANCES.includes(d.de)) corps.metadata.de = d.de;
  if (jeu.noel && Date.now() < FIN_NOEL) {
    corps.amount.value = jeu.noel; corps.metadata.offre = 'noel';
    corps.description = 'Offre de Noël, ' + jeu.libelle;
  }
  if (d.produit === 'duo') {
    const classes = paire(d.classes);
    if (!classes) return { erreur: 'donnees' };
    corps.metadata.classes = classes;
    corps.description = 'Pass ' + classes.replace('+', ' et ') + ' : maths, français, anglais, sciences et photos de Ma dictée (code à vie)';
  }
  const mail = String(d.mail || '').trim().slice(0, 200), mailOk = MAIL_OK.test(mail);
  if (d.produit === 'pass' && d.nom !== undefined) {
    // Ancienne page restée en cache : nom et mail saisis avant le paiement, le script Google envoie alors le code Tables Express par mail.
    const nom = String(d.nom || '').trim().slice(0, 100);
    if (nom.length < 3 || !mailOk) return { erreur: 'donnees' };
    Object.assign(corps.metadata, { app: 'tables-express', nom, mail });
    corps.webhookUrl = TABLES_WEBHOOK;
  } else if (mailOk) {
    // Mail facultatif pour tous les Pass (05/12 et 22/12/2026) : le script Google envoie un reçu avec le code. Le code du Pass famille ouvre aussi Tables Express.
    corps.metadata.recu = mail; corps.webhookUrl = TABLES_WEBHOOK;
  }
  const p = await mollie(env, 'POST', 'payments', corps);
  return { url: p._links.checkout.href, paiement: p.id, retour: site + page };
}
/* La 6e et le Pass famille (24/12/2026) : acheté avant le 1er janvier 2027 (heure de Paris), il l'ouvre à vie ; après, non.
   Un code ne porte pas de date : on note donc seulement les codes achetés APRÈS (clé n6:<code>). Tout code sans note garde la 6e. */
const FIN_6E = Date.parse('2027-01-01T00:00:00+01:00');
async function sixGardee(env, code) {
  if (Date.now() < FIN_6E || !env.CODES) return true;
  return !(await env.CODES.get('n6:' + String(code).toUpperCase().replace(/[^A-Z0-9]/g, '')));
}
async function retour(env, id) {
  if (!/^tr_[A-Za-z0-9]+$/.test(id)) return { erreur: 'non_paye' };
  const p = await mollie(env, 'GET', 'payments/' + id);
  const pack = !!p.metadata && p.metadata.produit === 'pack';
  const jeu = p.metadata && JEUX[p.metadata.produit];
  const prefixeJeu = jeu && (p.metadata.produit === 'duo' ? DUOS[p.metadata.classes] : jeu.prefixe);
  if (prefixeJeu && (p.amount.value === jeu.prix || (jeu.anciens || []).includes(p.amount.value))) { // anciens : paiement créé avant un changement de prix
    if (p.status === 'open' || p.status === 'pending' || p.status === 'authorized') return { attente: true };
    if (p.status !== 'paid') return { erreur: 'non_paye' };
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id)));
    const code = await codeNumero(env.SEED, ((h[0] << 8) | h[1]) % 32768, prefixeJeu), r = { code, produit: prefixeJeu, pack: false };
    if (prefixeJeu === 'PA') {
      r.six = !(Date.parse(p.createdAt) >= FIN_6E);
      if (!r.six && env.CODES && await sixGardee(env, code)) await env.CODES.put('n6:' + code.replace(/-/g, ''), '1');
    }
    return r;
  }
  if (!p.metadata || !((p.metadata.produit === 'dictee' && p.amount.value === PRIX) || (pack && p.amount.value === PRIX_PACK))) return { erreur: 'non_paye' };
  if (p.status === 'open' || p.status === 'pending' || p.status === 'authorized') return { attente: true };
  if (p.status !== 'paid') return { erreur: 'non_paye' };
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id)));
  return { code: await codeNumero(env.SEED, ((h[0] << 8) | h[1]) % 32768), pack };
}

async function compteur(cle, incrementer) {
  const jour = new Date().toISOString().slice(0, 10);
  const url = 'https://compteur.dictee/' + encodeURIComponent(cle) + '/' + jour;
  const cache = caches.default;
  const r = await cache.match(url);
  let n = r ? parseInt(await r.text(), 10) || 0 : 0;
  if (incrementer) { n++; await cache.put(url, new Response(String(n), { headers: { 'Cache-Control': 'max-age=90000' } })); }
  return n;
}

/* ---------- Appels au modèle ---------- */
async function demander(env, systeme, texte, image) {
  const contenu = image ? [{ type: 'text', text: texte }, { type: 'image_url', image_url: { url: image } }] : texte;
  const r = await env.AI.run(MODELE, {
    messages: [{ role: 'system', content: systeme }, { role: 'user', content: contenu }],
    max_tokens: 1200, temperature: 0.4
  });
  const t = (r && (r.response || (r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content))) || '';
  return typeof t === 'string' ? t : JSON.stringify(t);
}
function json(t) {
  if (typeof t === 'object') return t;
  const m = String(t).match(/\{[\s\S]*\}/);
  if (!m) throw new Error('réponse non JSON : ' + String(t).slice(0, 120));
  return JSON.parse(m[0]);
}
function propre(t) {
  return String(t || '').replace(/[’`]/g, '\'').replace(/[—–]\s?/g, '').replace(/\s+/g, ' ').replace(/\s+([,.])/g, '$1').trim();
}
const SYS = 'Tu es professeur des écoles en France. Tu écris en français impeccable : orthographe, accords, conjugaison et ponctuation sans aucune faute. Tu réponds uniquement avec un objet JSON valide, sans texte autour.';

/* Ce qu'on peut demander à chaque classe (programmes de français 2024-2025, cycles 2 et 3) : la dictée tirée d'une photo
   reste au niveau de la classe choisie (demande de Matthieu, 07/12/2026). */
const ATTENDUS = {
  CP: 'phrases très courtes au présent, mots simples et réguliers, pluriel des noms en -s, majuscule et point',
  CE1: 'phrases courtes ; présent, futur et passé composé des verbes courants ; accord dans le groupe nominal simple ; pluriel en -s et -x ; homophones a/à, et/est',
  CE2: 'présent, futur, imparfait et passé composé ; accord du verbe avec son sujet ; accords dans le groupe nominal ; homophones a/à, et/est, son/sont, on/ont',
  CM1: 'présent, imparfait, futur, passé composé et passé simple aux 3e personnes ; accord du participe passé avec être ; accords dans le groupe nominal ; homophones courants',
  CM2: 'tous les temps simples courants et le passé composé ; accord du participe passé avec être ; accords dans le groupe nominal et du verbe avec un sujet éloigné ou inversé ; homophones'
};

async function lecon(env, image, niveau) {
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(image || '')) return { erreur: 'image' };
  const r = json(await demander(env, SYS,
    `Voici la photo d'une leçon de français d'un élève de ${niveau}.
1. Repère la ou les règles d'orthographe, de grammaire ou de conjugaison de la leçon, et la liste de mots à apprendre s'il y en a une.
2. Repère les mots SURLIGNÉS (au surligneur fluo, ou entourés, soulignés en couleur) : ce sont les mots que l'élève doit apprendre en priorité.
3. Écris une NOUVELLE dictée originale de ${LONGUEUR[niveau]} mots, adaptée à un élève de ${niveau}, qui applique ces règles plusieurs fois. Utilise d'abord TOUS les mots surlignés, chacun au moins une fois, puis le plus possible d'autres mots de la leçon. Ne recopie pas les exemples de la leçon. Reste au niveau ${niveau} : ${ATTENDUS[niveau] || ATTENDUS.CE2}. Une petite histoire avec des phrases simples, des points et des virgules ; pas de tiret, pas de parenthèse, pas de guillemets, pas de chiffres.
Si la photo ne contient pas de leçon lisible, réponds {"erreur":"pas_lecon"}.
Sinon réponds : {"titre":"titre court","regles":["règle travaillée en quelques mots"],"surlignes":["mots surlignés, vide s'il n'y en a pas"],"mots":["mots de la leçon utilisés"],"texte":"la dictée"}`, image));
  if (r.erreur) return { erreur: 'pas_lecon' };
  if (!r.texte || r.texte.split(' ').length < 8) return { erreur: 'pas_lecon' };
  const texte = propre(r.texte), bas = texte.toLowerCase();
  // on ne garde que les mots surlignés vraiment présents dans la dictée
  const surlignes = (Array.isArray(r.surlignes) ? r.surlignes : []).map(propre).filter(m => m && bas.includes(m.toLowerCase())).slice(0, 20);
  return { titre: propre(r.titre).slice(0, 60) || 'Ma dictée', regles: (r.regles || []).slice(0, 4).map(propre), surlignes, mots: (r.mots || []).slice(0, 30).map(propre), texte };
}

const DIFFICULTE = {
  1: 'Difficulté 1 étoile sur 3 : phrases courtes et simples, vocabulaire très courant, chaque règle appliquée 3 ou 4 fois de façon évidente.',
  2: 'Difficulté 2 étoiles sur 3 : phrases un peu plus longues, vocabulaire du niveau, chaque règle appliquée 4 ou 5 fois.',
  3: 'Difficulté 3 étoiles sur 3 : phrases plus riches (deux propositions, compléments), quelques pièges classiques de la règle, chaque règle appliquée au moins 5 fois.'
};
async function regles(env, liste, niveau, etoiles) {
  const r0 = (Array.isArray(liste) ? liste : []).map(x => propre(x).slice(0, 120)).filter(Boolean).slice(0, 6);
  if (!r0.length) return { erreur: 'serveur' };
  const e = [1, 2, 3].includes(Number(etoiles)) ? Number(etoiles) : 2;
  const r = json(await demander(env, SYS,
    `Écris une dictée originale de ${LONGUEUR[niveau]} mots pour un élève de ${niveau}, conforme aux programmes de l'école primaire, qui fait travailler ces points : ${r0.join(' ; ')}.
${DIFFICULTE[e]}
Une petite histoire cohérente, avec des points et des virgules ; pas de tiret, pas de parenthèse, pas de chiffres. Vérifie chaque accord et chaque conjugaison.
Réponds : {"titre":"titre court","regles":["règle travaillée en quelques mots"],"texte":"la dictée"}`));
  if (!r.texte || r.texte.split(' ').length < 8) return { erreur: 'serveur' };
  return { titre: propre(r.titre).slice(0, 60) || 'Ma dictée', regles: (r.regles || r0).slice(0, 6).map(propre), texte: propre(r.texte) };
}

async function corriger(env, image, texte, niveau) {
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(image || '')) return { erreur: 'image' };
  // 1. transcription fidèle (fautes comprises), 2. comparaison mot à mot faite ici (pas par l'IA), 3. explications
  const t = json(await demander(env, 'Tu recopies des textes manuscrits d\'enfants exactement comme ils sont écrits, lettre par lettre, SANS JAMAIS corriger les fautes. Tu réponds uniquement en JSON.',
    `Cette photo montre la dictée écrite à la main par un élève de ${niveau}. Recopie exactement ce qu'il a écrit, mot par mot, avec ses fautes d'orthographe, ses accents oubliés et ses erreurs d'accord : ne corrige rien. Ignore le prénom et la date. Pour un mot illisible écris ?.
Réponds : {"transcription":"..."} ou {"erreur":"illisible"} si tu ne vois pas de texte manuscrit.`, image));
  if (t.erreur || !t.transcription) return { erreur: 'illisible' };
  const fautes = comparer(texte, t.transcription).slice(0, 25);
  if (fautes.length) {
    try {
      const ex = json(await demander(env, SYS,
        `Un élève de ${niveau} a fait ces fautes dans sa dictée (écrit → attendu) :
${fautes.map((f, i) => `${i + 1}. ${f.ecrit || '(mot oublié)'} → ${f.attendu}`).join('\n')}
Texte de la dictée : ${texte}
Pour chaque faute, donne en une phrase courte et simple, pour un enfant, la règle ou l'astuce qui permet de l'éviter. Réponds : {"regles":["...", "..."]} dans le même ordre.`));
      (ex.regles || []).forEach((r, i) => { if (fautes[i]) fautes[i].regle = propre(r); });
    } catch (e) { /* les explications sont un plus : on rend les fautes sans elles */ }
  }
  return { transcription: t.transcription, fautes };
}

async function adapter(env, fautes, texte, niveau) {
  const liste = fautes.slice(0, 15).map(f => (f.ecrit ? f.ecrit + ' → ' : '') + f.attendu + (f.regle ? ' (' + f.regle + ')' : '')).join('\n');
  if (!liste) return { erreur: 'serveur' };
  const r = json(await demander(env, SYS,
    `Un élève de ${niveau} s'est trompé sur ces mots dans sa dictée :
${liste}
Dictée d'origine : ${texte}
Écris une NOUVELLE dictée originale de ${LONGUEUR[niveau]} mots qui lui fait retravailler exactement ces difficultés : réutilise ces mots et d'autres mots qui suivent les mêmes règles, plusieurs fois. Une petite histoire avec des phrases simples, des points et des virgules ; pas de tiret, pas de parenthèse, pas de guillemets, pas de chiffres.
Réponds : {"titre":"titre court","regles":["règle travaillée"],"texte":"la dictée"}`));
  if (!r.texte) return { erreur: 'serveur' };
  return { titre: propre(r.titre).slice(0, 60) || 'Sur mes erreurs', regles: (r.regles || []).slice(0, 4).map(propre), texte: propre(r.texte) };
}

/* Comparaison mot à mot (plus longue sous-suite commune) : renvoie les mots attendus mal écrits ou oubliés. */
function comparer(attendu, ecrit) {
  const norm = s => String(s).replace(/[’`]/g, '\'').replace(/[«»"“”.,;:!?…()]/g, ' ').split(/\s+/).filter(Boolean);
  const A = norm(attendu), E = norm(ecrit);
  const eq = (a, e) => a.toLowerCase() === e.toLowerCase();
  const n = A.length, m = E.length, L = Array.from({ length: n + 1 }, () => new Int16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = eq(A[i], E[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const fautes = []; let i = 0, j = 0, att = [], ecr = [];
  const vider = () => {
    if (!att.length && !ecr.length) return;
    // aligne les blocs différents mot pour mot quand ils ont la même longueur, sinon un seul bloc
    if (att.length === ecr.length) att.forEach((a, k) => { if (ecr[k] !== '?') fautes.push({ attendu: a, ecrit: ecr[k] }); });
    else if (att.length) fautes.push({ attendu: att.join(' '), ecrit: ecr.filter(x => x !== '?').join(' ') });
    att = []; ecr = [];
  };
  while (i < n && j < m) {
    if (eq(A[i], E[j])) { vider(); i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) att.push(A[i++]);
    else ecr.push(E[j++]);
  }
  while (i < n) att.push(A[i++]);
  while (j < m) ecr.push(E[j++]);
  vider();
  return fautes;
}

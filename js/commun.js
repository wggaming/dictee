/* Copie de js/commun.js du dépôt geographie (carte de France, frise d'histoire) : ici, seuls les profils partagés (« Qui joue ? »), les fenêtres et la voix servent,
   pour l'album d'autocollants de Ma dictée (12/12/2026). Les profils sont gratuits dans Ma dictée (droit('dictee')). Le code d'accès de Ma dictée reste géré par js/app.js.
   Commun aux jeux complets (carte de France, frise d'histoire) : code d'accès, achat, profils, voix et sons.
   Le paiement et la vérification des codes passent par le service de Ma dictée (Cloudflare Worker dictee-ia, dépôt wggaming/dictee).
   Codes : GE = carte de France complète, FR = frise d'histoire, PA = Pass (tous les jeux). */
(function () {
  'use strict';
  var SERVICE = 'https://dictee-ia.wagramconseil15.workers.dev';
  /* Offre de Noël (22/12/2026, Matthieu) : Pass famille au prix d'un Pass classe jusqu'à la fin des vacances (reprise le lundi 4 janvier 2027). Le service de paiement applique la même date. */
  var NOEL = Date.now() < Date.parse('2027-01-04T00:00:00+01:00');
  var PRIX = { geo: '4,99 €', frise: '4,99 €', pass: NOEL ? '9,99 €' : '19,99 €' };
  var NOMS = { geo: 'la carte de France complète', frise: 'la frise d\'histoire complète' };
  var CONTACT = 'matthieu@wagramconseil.fr';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var track = function (n) { try { if (window.track) window.track(n); } catch (e) {} };

  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('wg-' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('wg-' + k, JSON.stringify(v)); } catch (e) {} }
  };

  /* ---------- droits ---------- */
  /* Codes partagés entre tous les sites *.wagramconseil.fr (cookie de domaine wg_codes, comme les sites de matières) : un code saisi sur un site vaut partout. */
  function codesDomaine() { try { var m = document.cookie.match(/(?:^|; )wg_codes=([^;]*)/); return m ? decodeURIComponent(m[1]).split('.').filter(Boolean) : []; } catch (e) { return []; } }
  function partagerCode(c) {
    try { var l = codesDomaine(); if (!c) return; if (l.indexOf(c) < 0) l.push(c); // réécrit à chaque visite : Safari efface les cookies posés en JavaScript après 7 jours
      var dom = /(^|\.)wagramconseil\.fr$/.test(location.hostname) ? '; domain=.wagramconseil.fr' : '';
      document.cookie = 'wg_codes=' + encodeURIComponent(l.join('.')) + dom + '; path=/; max-age=31536000; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : ''); } catch (e) {}
  }
  function code() { var c = store.get('code', ''); if (c) { partagerCode(c); return c; } var d = codesDomaine().filter(function (x) { return /^(PA|GE|FR)-/.test(x); })[0] || ''; if (d) partagerCode(d); return d; }
  function prefixe() { var c = code(); return c ? String(c).slice(0, 2).toUpperCase() : ''; }
  function droit(prod) { var p = prefixe(); return prod === 'dictee' /* Ma dictée : profils gratuits */ || p === 'PA' || (prod === 'geo' && p === 'GE') || (prod === 'frise' && p === 'FR'); }
  /* Identifiant aléatoire de l'appareil (cookie partagé par tous les sites *.wagramconseil.fr) : le service de paiement accepte chaque code sur 3 appareils au plus. */
  function appareil() {
    try {
      var m = document.cookie.match(/(?:^|; )wg_appareil=([a-z0-9]{8,40})/), v = m ? m[1] : localStorage.getItem('wg_appareil');
      if (!v || !/^[a-z0-9]{8,40}$/.test(v)) { var b = new Uint8Array(12); crypto.getRandomValues(b); v = Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
      localStorage.setItem('wg_appareil', v);
      var dom = /(^|\.)wagramconseil\.fr$/.test(location.hostname) ? '; domain=.wagramconseil.fr' : '';
      document.cookie = 'wg_appareil=' + v + dom + '; path=/; max-age=34560000; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
      return v;
    } catch (e) { return ''; }
  }
  function appeler(action, donnees) {
    return fetch(SERVICE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ action: action, appareil: appareil() }, donnees)) })
      .then(function (r) { return r.json(); }, function () { throw new Error('reseau'); })
      .then(function (d) { if (d && d.erreur === 'appareils') track('code-plafond'); if (!d || d.erreur) throw new Error(d && d.erreur || 'serveur'); return d; });
  }
  var MSG = { appareils: 'Ce code est déjà utilisé sur 3 appareils, le maximum prévu. Si c\'est une erreur, écrivez à matthieu@wagramconseil.fr.', reseau: 'Pas de connexion. Réessayez dans un instant.', code: 'Ce code n\'est pas reconnu. Vérifiez les lettres (O et 0, I et 1 n\'existent pas).', donnees: 'Indiquez votre prénom, votre nom et une adresse mail valide.', serveur: 'Le service ne répond pas. Réessayez dans une minute.' };
  function msg(e) { return MSG[e && e.message] || MSG.serveur; }

  /* ---------- fenêtres ---------- */
  function modal(html, onClose) {
    var m = document.createElement('div'); m.className = 'modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    m.innerHTML = '<div class="card"><button class="x" type="button" aria-label="Fermer">×</button>' + html + '</div>';
    var close = function () { m.remove(); if (onClose) onClose(); };
    m.addEventListener('click', function (e) { if (e.target === m || e.target.classList.contains('x')) close(); });
    document.body.appendChild(m); m.close = close; return m;
  }

  /* ---------- offre et achat ---------- */
  function offre(prod, raison, passDabord) {
    track('offre-vue-' + prod);
    var autre = prod === 'geo' ? 'frise' : 'geo';
    var listes = {
      geo: ['Les 18 régions avec l\'outre-mer et leurs capitales', 'Les 101 départements, leurs numéros et leurs préfectures', 'Les grands fleuves et les montagnes en quiz', 'Le contrôle sur carte muette, noté sur 20', 'Mes erreurs : on révise ce qui coince', 'Un profil par enfant (jusqu\'à 4)'],
      frise: ['Toutes les périodes du CM1 et du CM2, de Clovis à l\'euro', 'Les dynasties des rois de France', 'La frise muette, le quiz des dates et les événements dans l\'ordre', 'Le contrôle noté sur 20 et la révision des erreurs', 'Un profil par enfant (jusqu\'à 4)']
    };
    var unJeu = '<div class="offre"><h3>' + (prod === 'geo' ? 'Carte de France complète' : 'Frise d\'histoire complète') + ' · <span class="prix">' + PRIX[prod] + '</span></h3><ul>' + listes[prod].map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>' +
      '<button class="btn main" type="button" data-p="' + prod + '">Débloquer pour ' + PRIX[prod] + ', à vie</button></div>';
    var lePass = '<div class="offre pass"><h3>Pass famille · <span class="prix">' + PRIX.pass + '</span> à vie</h3>' + '<ul class="pass-liste"><li><b>8 jeux</b> : maths, français, anglais, sciences, dictée, géographie, histoire et tables.</li><li><b>Toutes les classes</b> du CP au CM2, pour tous vos enfants.</li><li><b>Un suivi pour vous</b> : <a href="https://jeux.wagramconseil.fr/parents.html?src=offre" target="_blank" rel="noopener">ce qui est acquis, ce qui reste à revoir</a>.</li></ul>' + '<p class="petit" style="margin:0 0 6px">' + (NOEL ? '<b>Offre de Noël</b> : 9,99 € jusqu\'au 3 janvier, 19,99 € ensuite.' : 'Un seul paiement, sans abonnement.') + '</p>' +
      '<button class="btn gold" type="button" data-p="pass">Débloquer tous les jeux · <span style="white-space:nowrap">' + PRIX.pass + '</span></button><p class="petit debloque" style="margin:8px 0 0"><b>⚡ Jeux débloqués tout de suite</b>, dès votre retour sur le site après le paiement.</p></div>';
    var m = modal('<h2>' + (raison ? esc(raison) : 'Débloquez ' + NOMS[prod]) + '</h2>' + lePass + unJeu +
      '<p class="petit">Paiement unique et sécurisé, sans abonnement. Le code s\'affiche juste après le paiement. <a href="legal.html#cgv">Conditions de vente</a></p>' +
      '<label class="petit" style="display:block">Votre mail pour recevoir le reçu et le code <span style="opacity:.7">(facultatif)</span><input class="field" id="f-mail" type="email" autocomplete="email" inputmode="email"></label>' +
      '<p class="err" id="a-err" hidden></p>' +
      '<details><summary>J\'ai déjà un code</summary><input class="field" id="a-code" placeholder="GE-XXXXX-XXXXX" autocapitalize="characters" autocomplete="off"><button class="btn" type="button" id="a-ok">Valider le code</button></details>');
    var err = function (t) { var e = $('#a-err', m); e.textContent = t; e.hidden = !t; };
    m.querySelectorAll('[data-p]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.getAttribute('data-p'), extra = {}, mail = $('#f-mail', m).value.trim();
        if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) return err('Cette adresse mail ne semble pas valide. Corrigez-la ou laissez la case vide.');
        if (mail) { extra.mail = mail; track('recu-mail'); }
        track('clic-achat-' + p); err(''); b.disabled = true; var t = b.textContent; b.textContent = 'Ouverture du paiement…';
        appeler('acheter_jeu', Object.assign({ produit: p, page: location.pathname.replace(/index\.html$/, '') || '/' }, extra))
          .then(function (r) { store.set('paiement', r.paiement); location.href = r.url; })
          .catch(function (e) { b.disabled = false; b.textContent = t; err(msg(e)); });
      });
    });
    m.classList.add('offre-modal');
    $('#a-ok', m).addEventListener('click', function () { saisirCode($('#a-code', m).value, m, err); });
    return m;
  }
  function saisirCode(v, m, err) {
    var c = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!/^(GE|FR|PA|DI)[A-Z0-9]{10}$/.test(c)) return err('Ce code ne ressemble pas à un code de jeu (il commence par GE-, FR- ou PA-).');
    c = c.slice(0, 2) + '-' + c.slice(2, 7) + '-' + c.slice(7);
    appeler('verifier', { code: c }).then(function (r) {
      if (r.produit === 'DI') return err('C\'est un code Ma dictée : il ne débloque pas ce jeu.');
      store.set('code', c); partagerCode(c); track('code-ok'); m.close(); location.reload();
    }).catch(function (e) { err(msg(e)); });
  }
  function retourAchat(essai, prod) {
    var id = store.get('paiement', '');
    if (!id) return;
    var m = $('.modal') || modal('<h2>Merci !</h2><p id="r-txt">Je vérifie le paiement…</p>');
    appeler('retour', { paiement: id }).then(function (r) {
      if (r.attente) { if (essai < 8) return setTimeout(function () { retourAchat(essai + 1, prod); }, 4000); track('achat-attente-longue'); $('#r-txt', m).textContent = 'Le paiement est encore en cours. Rechargez la page dans une minute.'; return; }
      store.set('code', r.code); partagerCode(r.code); store.set('paiement', ''); track('achat-ok-' + r.produit);
      history.replaceState(null, '', location.pathname);
      m.querySelector('.card').innerHTML = '<h2>Merci ! Voici votre code ⭐</h2><p class="code-achat">' + esc(r.code) + '</p><p>Il est déjà enregistré sur cet appareil. <b>Notez-le</b> pour l\'utiliser sur une autre tablette ou un autre téléphone.</p>' +
        (r.produit === 'PA' ? '<p>Avec le Pass, ce même code ouvre aussi <a href="https://dictee.wagramconseil.fr/">Ma dictée</a> (photos de leçon et correction). Il ouvre aussi <a href="https://jeux.wagramconseil.fr/">Tables Express</a>.</p>' : '') +
        '<div class="go"><button class="btn main" type="button" onclick="location.reload()">C\'est parti !</button></div>';
    }).catch(function (e) {
      /* paiement annulé ou refusé : on le dit, on oublie ce paiement et on rouvre l'offre (avant : impasse « écris-nous ») */
      if (e && e.message === 'non_paye') { store.set('paiement', ''); history.replaceState(null, '', location.pathname + location.hash); track('achat-echec'); if (!prod) return $('#r-txt', m).textContent = 'Le paiement n\'est pas allé au bout : rien n\'a été débité. Vous pouvez réessayer quand vous voulez.'; m.close(); offre(prod, 'Le paiement n\'est pas allé au bout : rien n\'a été débité', false); return; }
      $('#r-txt', m).innerHTML = 'Je n\'arrive pas à vérifier le paiement. Écrivez à <a href="mailto:' + CONTACT + '">' + CONTACT + '</a> : vous recevrez votre code.';
    });
  }

  /* ---------- profils (jusqu'à 4 enfants, progrès séparés) ----------
     12/12/2026 (Matthieu : « je veux qu'il y ait une harmonie dans les jeux ») : mêmes enfants que les jeux de maths, français, anglais,
     sciences et Tables Express (cookie de domaine wg_enfants = id~prénom~niveaux|…, wg_enfant = l'enfant qui joue, wg_enfants_x = profils supprimés).
     Les anciens profils propres à ce site sont repris une fois par prénom (accents et majuscules ignorés) : leurs étoiles passent au même enfant. */
  function lireCookie(n) { try { var m = document.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; } catch (e) { return ''; } }
  function poserCookie(n, v) {
    try { var dom = /(^|\.)wagramconseil\.fr$/.test(location.hostname) ? '; domain=.wagramconseil.fr' : '';
      document.cookie = n + '=' + encodeURIComponent(v) + dom + '; path=/; max-age=31536000; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : ''); } catch (e) {}
    store.set('c-' + n, v);
  }
  function reglage(n) { return lireCookie(n) || store.get('c-' + n, ''); }
  function maitre() { var v = reglage('wg_maitre'); return v === 'maitre' || v === 'maitresse' ? v : ''; }
  function supprimes() { return String(reglage('wg_enfants_x') || '').split('.').filter(function (x) { return /^p[a-z0-9]{1,15}$/.test(x) && x !== 'p1'; }); }
  function profils() { var x = supprimes(), l = store.get('profils', [{ id: 'p1', nom: 'Moi' }]).filter(function (p) { return x.indexOf(p.id) < 0; }); return l.length ? l : [{ id: 'p1', nom: 'Moi' }]; }
  function profil() { var l = profils(), a = store.get('profil', 'p1'); return l.filter(function (p) { return p.id === a; })[0] || l[0]; }
  function data(jeu) { return store.get(jeu + '-' + profil().id, { erreurs: {}, best: {}, notes: [] }); }
  function save(jeu, d) { store.set(jeu + '-' + profil().id, d); }
  function nomPropre(n) { return String(n || '').replace(/[~|]/g, ' ').trim().replace(/\s+/g, ' ').slice(0, 20); }
  function sansNom(n) { return !n || n === 'Moi'; }
  function cleNom(n) { return String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, ''); }
  function lireEnfants() {
    var x = supprimes();
    return (reglage('wg_enfants') || '').split('|').map(function (e) { var p = e.split('~'); return /^p[a-z0-9]{0,15}$/.test(p[0]) ? { id: p[0], nom: nomPropre(p[1]), h: (p[2] || '').replace(/[^0-5]/g, '').slice(-12) } : null; }).filter(function (e) { return e && x.indexOf(e.id) < 0; });
  }
  function ecrireEnfants(l) { poserCookie('wg_enfants', l.slice(0, 4).map(function (e) { return e.id + '~' + nomPropre(e.nom) + '~' + (e.h || ''); }).join('|')); }
  function publierEnfants() {
    var c = lireEnfants();
    profils().forEach(function (p) {
      var e = c.filter(function (x) { return x.id === p.id; })[0];
      if (e) { if (!sansNom(p.nom)) e.nom = p.nom; } else c.push({ id: p.id, nom: sansNom(p.nom) ? '' : p.nom, h: '' });
    });
    ecrireEnfants(c); poserCookie('wg_enfant', profil().id);
  }
  /* un ancien profil de ce site devient l'enfant partagé du même prénom : ses données (wg-<jeu>-<id>) sont fusionnées dans celles de l'enfant */
  function fusionner(a, b) {
    var o = Object.assign({}, a || {}, b || {});
    ['erreurs', 'ecl'].forEach(function (k) { o[k] = Object.assign({}, (a || {})[k] || {}, (b || {})[k] || {}); });
    o.best = Object.assign({}, (a || {}).best || {}); Object.keys((b || {}).best || {}).forEach(function (k) { o.best[k] = Math.max(+o.best[k] || 0, +b.best[k] || 0); });
    o.notes = ((a || {}).notes || []).concat((b || {}).notes || []);
    return o;
  }
  function reprendre(ancien, nouveau) {
    try {
      var ks = []; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.slice(-ancien.length - 1) === '-' + ancien && k.indexOf('wg-') === 0) ks.push(k); }
      ks.forEach(function (k) { var kn = k.slice(0, -ancien.length) + nouveau, va = JSON.parse(localStorage.getItem(k)), vn = JSON.parse(localStorage.getItem(kn) || 'null');
        localStorage.setItem(kn, JSON.stringify(va && typeof va === 'object' && !Array.isArray(va) ? fusionner(vn, va) : (vn == null ? va : vn))); localStorage.removeItem(k); });
    } catch (e) {}
  }
  (function () { /* à l'ouverture : les prénoms et l'enfant choisis dans un autre jeu s'appliquent ici */
    var c = lireEnfants(), l = profils(), modif = false;
    l = l.filter(function (p) {
      if (p.id === 'p1' || c.some(function (e) { return e.id === p.id; })) return true;
      var e = c.filter(function (x) { return x.nom && x.id !== p.id && cleNom(x.nom) === cleNom(p.nom); })[0]; /* 13/12 : aussi quand l'enfant partagé est déjà dans la liste locale (sinon 2 « Éléonore ») */
      if (!e) return true;
      reprendre(p.id, e.id); if (store.get('profil', '') === p.id) store.set('profil', e.id); modif = true; return false;
    });
    c.forEach(function (e) {
      var p = l.filter(function (x) { return x.id === e.id; })[0];
      if (!p && l.length < 4) { l.push({ id: e.id, nom: e.nom || 'Enfant ' + (l.length + 1) }); modif = true; }
      else if (p && e.nom && e.nom !== p.nom) { p.nom = e.nom; modif = true; }
    });
    if (modif) store.set('profils', l);
    var a = reglage('wg_enfant');
    if (a && l.some(function (p) { return p.id === a; })) store.set('profil', a);
    publierEnfants();
  })();
  function poserPrenom(v) {
    v = nomPropre(v); if (!v) return;
    var l = profils(), id = profil().id;
    l.forEach(function (p) { if (p.id === id) p.nom = v; }); store.set('profils', l); publierEnfants();
  }
  /* « Qui joue ? » : on choisit parmi les enfants déjà connus sans code ; en ajouter un demande la version complète (comme les autres jeux) */
  function profilsUI(prod, onChange) {
    var l = profils(), plein = droit(prod);
    if (!plein && l.length < 2) return offre(prod, 'Un profil par enfant, avec la version complète');
    var m = modal('<h2>Qui joue ?</h2><div class="profils">' + l.map(function (p) { return '<button class="btn' + (p.id === profil().id ? ' main' : '') + '" type="button" data-id="' + p.id + '">' + esc(sansNom(p.nom) ? 'Moi' : p.nom) + '</button>'; }).join('') + '</div>' +
      (l.length < 4 && plein ? '<form id="np"><input class="field" name="n" maxlength="20" placeholder="Prénom d\'un autre enfant"><button class="btn" type="submit">Ajouter</button></form>' : '') +
      '<p class="petit">Chaque enfant garde ses étoiles, ses notes et ses erreurs à réviser.' + (window.WGSauve ? ' <button class="lien petit" type="button" id="wgs-ouvrir">👤 Mon compte (code)</button>' : '') + '</p>');
    var bs = $('#wgs-ouvrir', m); if (bs) bs.addEventListener('click', function () { m.close(); window.WGSauve.ouvrir(); });
    m.querySelectorAll('[data-id]').forEach(function (b) { b.addEventListener('click', function () { store.set('profil', b.getAttribute('data-id')); publierEnfants(); m.close(); onChange(); }); });
    var f = $('#np', m); if (f) f.addEventListener('submit', function (e) {
      e.preventDefault(); var n = nomPropre(f.n.value); if (!n) return;
      var id = 'p' + Date.now().toString(36); l.push({ id: id, nom: n }); store.set('profils', l); store.set('profil', id); publierEnfants(); m.close(); onChange();
    });
  }

  /* ---------- voix et sons ---------- */
  var son = store.get('son', true), AC = null, voix = null;
/* Voix commune des jeux Wagram (02/12/2026, demande de Matthieu) : voix de femme par défaut, voix d'homme si l'enfant
   a répondu « Un maître » sur https://jeux.wagramconseil.fr/nos-jeux.html.
   Le choix est dans le cookie de domaine wg_maitre (maitresse | maitre ; absent = voix de femme), partagé par tous les sous-domaines
   (clé convenue avec le fil des jeux matières le 02/12) ; la classe est dans wg_classe (CP | CE1 | CE2 | CM1 | CM2).
   L'API de synthèse vocale ne donne pas le genre d'une voix : on le devine d'après son nom (Apple, Google, Microsoft, Android).
   Usage : ajouter wgVoixScore(v) au score de tri des voix ; la voix du bon genre passe devant (+10), l'autre derrière (-10). */
function wgVoixGenre() { return /(?:^|; )wg_maitre=maitre(?:;|$)/.test(document.cookie) ? 'h' : 'f'; }
function wgVoixScore(v) {
  var F = /am[ée]lie|audrey|aur[ée]lie|marie|julie|hortense|denise|c[ée]line|virginie|chantal|h[ée]l[èe]ne|\bl[ée]a\b|elsa|[ée]lo[iï]se|vivienne|brigitte|coralie|ariane|sylvie|jos[ée]phine|yvette|charline|jacqueline|google fran|female|femme|samantha|kate|serena|karen|moira|tessa|fiona|victoria|susan|hazel|libby|sonia|maisie|emma|amy|ava|allison|zira|jenny|aria|joanna|salli/i;
  var H = /thomas|daniel|henri|\bpaul\b|nicolas|jacques|r[ée]my|antoine|\bjean\b|alain|fabrice|guillaume|g[ée]rard|j[ée]r[ôo]me|maurice|\byves\b|louis|thierry|mathieu|olivier|\bmale\b|homme|arthur|oliver|\balex\b|\bfred\b|ryan|george|\bguy\b|david|mark|james|eric|brian|matthew|joey|justin/i;
  var g = wgVoixGenre(), n = (v && v.name) || '';
  if (/female/i.test(n)) return g === 'f' ? 10 : -10;
  var f = F.test(n), h = H.test(n);
  if (f && !h) return g === 'f' ? 10 : -10;
  if (h && !f) return g === 'h' ? 10 : -10;
  return 0;
}
  function voixFr() { try { var v = speechSynthesis.getVoices().filter(function (x) { return /^fr/i.test(x.lang); }); var sc = function (v) { return (/fr-FR/i.test(v.lang) ? 4 : 0) + (/amélie|amelie|audrey|aurélie|aurelie|marie|julie|hortense|denise|eloise|éloïse|vivienne|brigitte|celeste|coralie|jacqueline|josephine|yvette|virginie|google français|female|femme/i.test(v.name) ? 3 : 0) - (/thomas|daniel|jacques|nicolas|\bpaul\b|henri|alain|claude|jérôme|jerome|maurice|\byves\b|rémy|remy|\bmale\b|homme/i.test(v.name) ? 3 : 0) + (v.localService ? 1 : navigator.onLine === false ? -100 : 0) + (typeof wgVoixScore === 'function' ? wgVoixScore(v) : 0); }; v.sort(function (a, b) { return sc(b) - sc(a); }); voix = v[0] || null; /* voix de femme par défaut */ } catch (e) {} }
  try { voixFr(); speechSynthesis.onvoiceschanged = voixFr; } catch (e) {}
  /* sans réseau, une voix en ligne (Google sur ordinateur) resterait muette : on prend une voix de l'appareil */
  window.addEventListener('offline', voixFr); window.addEventListener('online', voixFr);
  /* Texte envoyé à la voix (français) : les voix de synthèse lisent mal les inversions à trait d'union.
     « fabrique-t-on » était dit « fabrique… té… on », « est-ce » « è-se » : on écrit ce qu'on doit ENTENDRE
     (« fabrique t'on » = « fabrique-ton », « esse » = « èss »). L'écran garde l'orthographe juste. */
  function pourVoix(t) {
    var L = 'A-Za-zÀ-ÖØ-öø-ÿŒœ';
    return String(t)
      .replace(new RegExp('(^|[^' + L + '])((?:[Qq]u\')?)([Ee])st-ce(?![' + L + '])', 'g'), function (m, a, q, e) { return a + q + e + 'sse'; })
      .replace(new RegExp('([' + L + ']+)-t-(on|il|elle|ils|elles)(?![' + L + '-])', 'g'), '$1 t\'$2')
      .replace(new RegExp('([' + L + ']*[tdTD])-(on|il|elle|ils|elles)(?![' + L + '-])', 'g'), '$1 t\'$2')
      .replace(new RegExp('(^|[^' + L + '])([Aa])s-tu(?![' + L + '])', 'g'), '$1$2 tu')
      /* « ranger » était lu « rangeur » (la voix le prend pour le nom anglais) : tout mot en -anger(s)
         se dit « -angé » (ranger, déranger, manger, changer, boulanger, danger…), on l'écrit ainsi pour la voix. */
      .replace(new RegExp('anger(?=s?(?![' + L + ']))', 'g'), 'angé');
  }
  function dire(t) { if (!son) return; try { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(pourVoix(t)); u.lang = 'fr-FR'; if (voix) u.voice = voix; u.rate = .95; speechSynthesis.speak(u); } catch (e) {} }
  function ton(seq) {
    if (!son) return;
    try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); var t = AC.currentTime;
      seq.forEach(function (s) { var o = AC.createOscillator(), g = AC.createGain(); o.type = s[3] || 'sine'; o.frequency.value = s[0]; g.gain.setValueAtTime(.0001, t + s[2]); g.gain.exponentialRampToValueAtTime(.18, t + s[2] + .02); g.gain.exponentialRampToValueAtTime(.0001, t + s[2] + s[1]); o.connect(g); g.connect(AC.destination); o.start(t + s[2]); o.stop(t + s[2] + s[1] + .05); });
    } catch (e) {}
  }
  function setSon(v) { son = v; store.set('son', v); if (!v) try { speechSynthesis.cancel(); } catch (e) {} }
  function confettis() {
    var cols = ['#ffd166', '#ef476f', '#06c2ac', '#4d96ff', '#8ac926', '#ff8c42'];
    for (var i = 0; i < 40; i++) { var c = document.createElement('i'); c.className = 'cf'; c.style.left = Math.random() * 100 + 'vw'; c.style.background = cols[i % cols.length]; c.style.animationDuration = (1.8 + Math.random() * 1.8) + 's'; c.style.animationDelay = Math.random() * .5 + 's'; document.body.appendChild(c); setTimeout(c.remove.bind(c), 4500); }
  }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function mention(n) { return n >= 18 ? 'Excellent !' : n >= 15 ? 'Très bien !' : n >= 12 ? 'Bien joué !' : n >= 8 ? 'Encore un effort !' : 'Révise et réessaie !'; }

  window.WG = {
    pourVoix: pourVoix,
    store: store, droit: droit, offre: offre, modal: modal, esc: esc, track: track,
    profil: profil, profilsUI: profilsUI, data: data, save: save, poserPrenom: poserPrenom, reglage: reglage, poserCookie: poserCookie, maitre: maitre, nomProfil: function () { var n = profil().nom; return sansNom(n) ? 'Moi' : n; },
    dire: dire, son: function () { return son; }, setSon: setSon,
    ok: function () { ton([[660, .18, 0], [880, .28, .12]]); }, non: function () { ton([[220, .25, 0, 'triangle']]); }, gagne: function () { ton([[523, .2, 0], [659, .2, .15], [784, .2, .3], [1047, .5, .45]]); },
    confettis: confettis, shuffle: shuffle, mention: mention,
    initAchat: function (prod) {
      if (/[?&]achat=1/.test(location.search)) return retourAchat(0, prod);
      /* Achat payé mais page fermée avant le retour (22/12/2026) : on vérifie le paiement en attente à la visite suivante et on affiche le code. */
      var enAttente = store.get('paiement', '');
      if (enAttente) appeler('retour', { paiement: enAttente }).then(function (r) { if (!r.attente) retourAchat(0, prod); }).catch(function (e) { if (e && e.message === 'non_paye') store.set('paiement', ''); });
      /* ?offre=pass : arrivée depuis l'écran de fin des parties gratuites d'un autre jeu (Tables Express, Ma dictée) */
      var o = location.search.match(/[?&]offre=(pass|geo|frise)/);
      if (o && prod) { history.replaceState(null, '', location.pathname + location.hash); if (!droit(o[1] === 'pass' ? 'pass' : prod)) offre(o[1] === 'pass' ? prod : o[1], o[1] === 'pass' ? 'Le Pass famille' : null, o[1] === 'pass'); }
    }
  };
})();

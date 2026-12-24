/* Écrans, lecture à voix haute et correction. Le découpage du texte est dans lecteur.js, les appels IA dans ia.js. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var track = window.track || function () {};
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('dictee.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('dictee.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  var niveauParId = {}; NIVEAUX.forEach(function (n) { niveauParId[n.id] = n; });

  /* ---------- Navigation ---------- */
  var ECRANS = ['accueil', 'niveau', 'regles', 'pret', 'dictee', 'fin', 'correction', 'photo'];
  function afficher(nom, pousser) {
    if (nom !== 'dictee') arreter();
    ECRANS.forEach(function (e) { $('ecran-' + e).hidden = e !== nom; });
    window.scrollTo(0, 0);
    if (pousser !== false) try { history.pushState({ ecran: nom }, '', nom === 'accueil' ? '#/' : '#/' + nom); } catch (e) {}
    document.body.dataset.ecran = nom;
    garderEcranAllume(nom === 'dictee');
    if (nom === 'accueil') majAlbum();
    textes(nom !== 'accueil' && etat.niveau ? etat.niveau.id : '');
  }
  /* 24/12 (Matthieu : « affiche les informations propres à chaque classe sélectionnée ») : data-cl = texte de ces classes seulement,
     data-toutes = affiché tant qu'aucune classe n'est choisie, data-seul = affiché seulement quand une classe est choisie. */
  function textes(id) {
    document.querySelectorAll('[data-cl]').forEach(function (e) { e.hidden = id ? e.getAttribute('data-cl').split(' ').indexOf(id) < 0 : e.hasAttribute('data-seul'); });
    document.querySelectorAll('[data-toutes]').forEach(function (e) { e.hidden = !!id; });
  }

  /* L'écran reste allumé pendant la dictée (y compris en pause) ; il peut se mettre en veille ailleurs. */
  var verrou = null, veutVerrou = false;
  function garderEcranAllume(oui) {
    veutVerrou = oui;
    if (!('wakeLock' in navigator)) return;
    if (oui && !verrou) {
      navigator.wakeLock.request('screen').then(function (v) {
        if (!veutVerrou) { v.release(); return; }
        verrou = v; v.addEventListener('release', function () { if (verrou === v) verrou = null; });
      }).catch(function () {});
    } else if (!oui && verrou) { var v = verrou; verrou = null; v.release().catch(function () {}); }
  }
  // le navigateur lâche le verrou quand l'onglet est caché : on le reprend au retour
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && veutVerrou) garderEcranAllume(true); });
  window.addEventListener('popstate', function (ev) {
    var nom = ev.state && ev.state.ecran;
    if (nom === 'dictee') nom = 'pret'; // revenir en arrière pendant une dictée = la mettre en pause sur l'écran « prêt »
    if (!nom || ECRANS.indexOf(nom) < 0 || (nom !== 'accueil' && !etat.dictee && nom !== 'niveau')) nom = 'accueil';
    if (nom === 'niveau' && !etat.niveau) nom = 'accueil';
    afficher(nom, false);
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-nav]'), function (b) {
    b.addEventListener('click', function (e) { e.preventDefault(); afficher(b.getAttribute('data-nav')); });
  });
  $('btn-parents').addEventListener('click', function () { afficher('accueil'); $('parents').scrollIntoView({ behavior: 'smooth' }); });

  var etat = { niveau: null, dictee: null, plan: null, idx: 0, joue: false, attente: false, dernierMorceau: -1, timer: null, jeton: 0, dernierRetour: 0, fautes: {} };

  /* ---------- Accueil ---------- */
  function boutonNiveau(n, cls) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'niv ' + (cls || ''); b.style.setProperty('--c', n.couleur);
    b.innerHTML = n.nom + (cls ? '' : '<small>' + n.age + '</small>');
    b.dataset.niv = n.id;
    return b;
  }
  NIVEAUX.forEach(function (n) {
    var b = boutonNiveau(n);
    b.addEventListener('click', function () { ouvrirNiveau(n.id); });
    $('niveaux').appendChild(b);
  });

  function mesDictees() { return store.get('mes', []); }
  function rafraichirMes() {
    var mes = mesDictees(), box = $('liste-mes');
    $('mes-dictees').hidden = !mes.length;
    box.innerHTML = '';
    mes.slice().reverse().forEach(function (d) {
      box.appendChild(itemDictee(d, niveauParId[d.niveau] || NIVEAUX[2], d.origine === 'erreurs' ? 'Sur mes erreurs' : 'Sur ma leçon'));
    });
  }

  function itemDictee(d, n, sous) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'item';
    var nb = Lecteur.nettoyer(d.x).split(' ').length;
    var et = d.etoiles ? ' · ' + '⭐⭐⭐'.slice(0, d.etoiles * 1) : '';
    b.innerHTML = '<span class="pastille" style="--c:' + n.couleur + '">' + n.nom + '</span><span>' + echap(d.t) + '<small>' + (sous ? echap(sous) + ' · ' : '') + nb + ' mots' + et + '</small></span>';
    b.addEventListener('click', function () { preparer(d, n); });
    return b;
  }

  function ouvrirNiveau(id) {
    dessinerNiveau(id);
    track('niveau-' + id);
    afficher('niveau');
  }
  /* 12/12/2026 (harmonie des jeux) : les dictées faites sont celles de l'enfant qui joue (album, js/album.js) */
  function faitesEnfant(id) {
    var faites = store.get('faites', {}), r = {};
    if (!window.WGA) return faites;
    DICTEES[id].forEach(function (d, i) { var k = id + '-' + (i + 1), e = WGA.best(k); if (e) r[k] = e >= 3 ? 0 : 1; });
    return r;
  }
  function dessinerNiveau(id) {
    var n = niveauParId[id]; etat.niveau = n; store.set('classe', id);
    $('niveau-titre').textContent = 'Dictées de ' + n.nom;
    $('niveau-intro').textContent = n.intro;
    var box = $('liste-dictees'); box.innerHTML = '';
    var faites = faitesEnfant(id);
    // difficulté en étoiles : les plus courtes de la classe ⭐, les plus longues ⭐⭐⭐
    var tri = DICTEES[id].map(function (d) { return Lecteur.nettoyer(d.x).split(' ').length; }).slice().sort(function (a, b) { return a - b; });
    DICTEES[id].forEach(function (d, i) {
      d.id = id + '-' + (i + 1);
      var rang = tri.indexOf(Lecteur.nettoyer(d.x).split(' ').length) / Math.max(1, tri.length - 1);
      d.etoiles = rang < 0.34 ? 1 : rang < 0.67 ? 2 : 3;
      box.appendChild(itemDictee(d, n, faites[d.id] != null ? (faites[d.id] === 0 ? '🐾 Sans faute' : '✓ Déjà faite') : ''));
    });
    $('btn-regles-niveau').hidden = !iaActive;
    if (window.WGA) WGA.ligne($('btn-hasard'), lancerAlbum, n.nom);
  }
  $('btn-hasard').addEventListener('click', function () {
    var l = DICTEES[etat.niveau.id], faites = faitesEnfant(etat.niveau.id);
    var pas = l.filter(function (d) { return faites[d.id] == null; });
    var choix = (pas.length ? pas : l)[Math.floor(Math.random() * (pas.length || l.length))];
    track('hasard'); preparer(choix, etat.niveau);
  });

  /* ---------- Qui joue ? et album (12/12/2026, mêmes enfants et autocollants que les autres jeux : js/commun.js, js/fidelite.js, js/album.js) ---------- */
  function lancerAlbum(cls, i) { var n = niveauParId[cls], d = DICTEES[cls] && DICTEES[cls][i]; if (!n || !d) return; d.id = cls + '-' + (i + 1); preparer(d, n); }
  function majAlbum() {
    if (!window.WGA) return;
    var c = niveauParId[store.get('classe', '')];
    if (document.body.dataset.ecran === 'accueil') WGA.ligne($('niveaux'), lancerAlbum, c ? c.nom : '');
  }
  function majProfil() {
    if (!window.WG) return;
    var b = $('btn-profil'); b.hidden = false; b.textContent = '👤 ' + WG.nomProfil();
    if (document.body.dataset.ecran === 'niveau' && etat.niveau) dessinerNiveau(etat.niveau.id); else majAlbum();
  }
  $('btn-profil').addEventListener('click', function () { if (window.WG) WG.profilsUI('dictee', majProfil); });
  majProfil();
  function dicteeAlbum() { return !!(window.WGA && etat.dictee && /^(cp|ce1|ce2|cm1|cm2)-\d+$/.test(etat.dictee.id || '') && DICTEES[etat.niveau.id] && DICTEES[etat.niveau.id].indexOf(etat.dictee) >= 0); }
  function finAlbum(fautes, zone) {
    if (etat.albumFait || !dicteeAlbum()) return;
    etat.albumFait = true; $('btn-corrige').hidden = true;
    var html = WGA.fin(etat.dictee.id, fautes);
    if (!html) return;
    var div = document.createElement('div'); div.className = 'album-fin'; div.innerHTML = html; zone.appendChild(div);
    WGA.brancherFin(div, majProfil);
  }
  $('btn-corrige').addEventListener('click', function () { track('corrige-fini'); finAlbum(Object.keys(etat.fautes).length, $('album-fin')); });

  /* ---------- Préparation ---------- */
  function preparer(d, n) {
    etat.dictee = d; etat.niveau = n; etat.adaptee = null;
    $('retour-pret').onclick = function () { if (DICTEES[n.id].indexOf(d) >= 0) ouvrirNiveau(n.id); else afficher('accueil'); };
    verifierVoix();
    afficher('pret');
  }
  ['opt-ponct', 'opt-attente'].forEach(function (id) {
    var v = store.get(id, null); if (v != null) $(id).checked = v;
    $(id).addEventListener('change', function () { store.set(id, $(id).checked); });
  });
  (function () {
    var t = store.get('tempo', '1');
    Array.prototype.forEach.call(document.querySelectorAll('input[name=tempo]'), function (r) {
      r.checked = r.value === t; r.addEventListener('change', function () { store.set('tempo', r.value); });
    });
  })();
  /* Vitesse de la voix choisie par l'enfant (mémorisée) : multiplie la vitesse du niveau.
     « Normale » est un peu plus lente qu'avant (l'ancienne vitesse correspond à peu près à « Rapide »). */
  /* 07/12/2026 (Matthieu : « la lecture doit être fluide », « conservatoire » lu « conservatoi-reu ») : une voix trop ralentie
     détache les syllabes et prononce les e muets. On garde un débit proche du naturel ; la lenteur vient des silences
     entre les groupes de mots et du temps laissé pour écrire. */
  var VOIX_V = { lente: 0.88, normale: 1, rapide: 1.1 };
  function majVitesseVoix(v) {
    if (!VOIX_V[v]) v = 'normale';
    Array.prototype.forEach.call(document.querySelectorAll('input[name=voixv], input[name=voixv2]'), function (r) { r.checked = r.value === v; });
    return v;
  }
  function vitesseVoix(base) {
    var r = document.querySelector('input[name=voixv]:checked');
    return Math.round(base * (VOIX_V[r ? r.value : 'normale'] || 0.9) * 100) / 100;
  }
  (function () {
    majVitesseVoix(store.get('voix-vitesse', 'normale'));
    Array.prototype.forEach.call(document.querySelectorAll('input[name=voixv], input[name=voixv2]'), function (r) {
      r.addEventListener('change', function () {
        if (!r.checked) return;
        store.set('voix-vitesse', majVitesseVoix(r.value)); track('voix-' + r.value);
        // pendant la dictée : si la voix parle, elle reprend ce morceau à la nouvelle vitesse ; ailleurs, petit exemple
        if (document.body.dataset.ecran === 'dictee' && etat.plan) { if (etat.joue && etat.timer == null) lancer(etat.idx); } // (pendant le temps d'écriture : rien à couper, la suite sera lue à la nouvelle vitesse)
        else { deverrouillerVoix(); parler('Je lis à cette vitesse.', vitesseVoix(etat.niveau ? etat.niveau.vitesse : 0.86), function () {}); }
      });
    });
  })();
  function tempo() { var r = document.querySelector('input[name=tempo]:checked'); return r ? parseFloat(r.value) : 1; }

  $('btn-go').addEventListener('click', function () {
    var n = etat.niveau, opts = { max: n.mots, ponct: $('opt-ponct').checked };
    etat.plan = Lecteur.plan(etat.dictee.x, opts);
    var st = etat.plan.steps;
    // petites annonces dites aux changements d'étape
    for (var i = 0; i < st.length; i++) {
      if ((st[i].type === 'morceau' || st[i].type === 'phrase') && (i === 0 || st[i - 1].type === 'ecoute')) st[i].annonce = 'À toi d\'écrire.';
      if (st[i].type === 'relecture' && st[i - 1] && st[i - 1].type !== 'relecture') st[i].annonce = 'Je relis toute la dictée. Vérifie ta feuille.';
    }
    etat.idx = 0; etat.dernierMorceau = -1; etat.fautes = {};
    afficher('dictee');
    track('debut-' + n.id + (etat.dictee.origine ? '-' + etat.dictee.origine : ''));
    deverrouillerVoix();
    lancer(0);
  });
  $('btn-test-voix').addEventListener('click', function () { deverrouillerVoix(); parler('Bonjour ! Je vais te lire ta dictée.', vitesseVoix(etat.niveau ? etat.niveau.vitesse : 0.86), function () {}); });

  /* ---------- Voix ---------- */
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
  var synth = window.speechSynthesis, voix = null;
  function choisirVoix() {
    if (!synth) return;
    var vs = synth.getVoices().filter(function (v) { return /^fr(-|_|$)/i.test(v.lang); });
    var pref = ['fr-FR', 'fr_FR'];
    vs.sort(function (a, b) {
      // voix de femme par défaut (demande des parents) : noms féminins connus devant, masculins derrière
      var s = function (v) { return (pref.indexOf(v.lang) >= 0 ? 4 : 0) + (v.localService ? 1 : navigator.onLine === false ? -100 : 0) + (/google|amélie|amelie|audrey|marie|denise|hortense/i.test(v.name) ? 2 : 0) + (/natural|neural|premium|enhanced|online|amélioré|qualité supérieure/i.test(v.name) ? 6 : 0) + (/amélie|amelie|audrey|aurélie|aurelie|marie|julie|hortense|denise|eloise|éloïse|vivienne|brigitte|celeste|coralie|jacqueline|josephine|yvette|virginie|google français|female|femme/i.test(v.name) ? 3 : 0) - (/thomas|daniel|jacques|nicolas|\bpaul\b|henri|alain|claude|jérôme|jerome|maurice|\byves\b|rémy|remy|\bmale\b|homme/i.test(v.name) ? 3 : 0) + (typeof wgVoixScore === 'function' ? wgVoixScore(v) : 0); };
      return s(b) - s(a);
    });
    voix = vs[0] || null;
  }
  if (synth) { choisirVoix(); if (synth.addEventListener) synth.addEventListener('voiceschanged', choisirVoix); else synth.onvoiceschanged = choisirVoix;
    /* sans réseau, une voix en ligne (Google sur ordinateur) resterait muette : on prend une voix de l'appareil */
    window.addEventListener('offline', choisirVoix); window.addEventListener('online', choisirVoix); }
  function verifierVoix() {
    var a = $('alerte-voix');
    if (!synth || !window.SpeechSynthesisUtterance) { a.hidden = false; a.textContent = 'Ce navigateur ne sait pas lire à voix haute. Essaie avec Chrome, Safari ou Edge.'; return; }
    choisirVoix();
    a.hidden = !(synth.getVoices().length && !voix);
    a.textContent = 'Aucune voix française trouvée sur cet appareil : la lecture risque d\'avoir un accent. Ajoute la voix « Français » dans les réglages de langue.';
  }
  function deverrouillerVoix() { // iOS : la première lecture doit partir d'un geste
    if (!synth) return;
    try { synth.cancel(); var u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'fr-FR'; synth.speak(u); } catch (e) {}
  }

  /* Plusieurs énoncés séparés par | (groupe de mots | « virgule ») : lus l'un après l'autre avec un petit silence. */
  function parler(texte, vitesse, fin) {
    var bouts = String(texte).split(/\s*\|\s*/).filter(Boolean);
    if (bouts.length <= 1) return parler1(bouts[0] || texte, vitesse, fin);
    var mon = etat.jeton + 1, k = 0;
    (function suite() {
      if (k > 0 && mon !== etat.jeton) return; // arrêté ou relancé entre deux énoncés
      var b = bouts[k++];
      parler1(b, vitesse, function () {
        mon = etat.jeton;
        if (k >= bouts.length) return fin();
        etat.timerBout = setTimeout(function () { if (mon === etat.jeton) suite(); }, 320);
      });
      mon = etat.jeton;
    })();
  }
  function parler1(texte, vitesse, fin) {
    if (!synth) { setTimeout(fin, 1500); return; }
    var mon = ++etat.jeton, fini = false;
    var u = new SpeechSynthesisUtterance(Lecteur.pourVoix(texte));
    u.lang = 'fr-FR'; if (voix) u.voice = voix; u.rate = vitesse;
    var terminer = function () { if (fini || mon !== etat.jeton) return; fini = true; clearTimeout(garde); fin(); };
    u.onend = terminer;
    u.onerror = function (e) { if (e && (e.error === 'interrupted' || e.error === 'canceled')) return; terminer(); };
    // garde-fou : certains navigateurs n'envoient jamais « fin de lecture »
    var duree = (texte.length * 95 / vitesse) + 4000;
    var garde = setTimeout(function verif() { if (mon !== etat.jeton || fini) return; if (synth.speaking) { garde = setTimeout(verif, 1500); return; } terminer(); }, duree);
    synth.speak(u);
    if (synth.paused) synth.resume();
  }
  function arreter() {
    etat.jeton++; clearTimeout(etat.timer); clearTimeout(etat.timerBout); etat.timer = null; etat.joue = false;
    if (synth) try { synth.cancel(); } catch (e) {}
  }

  /* ---------- Lecture de la dictée ---------- */
  function vitesse(step) { var v = etat.niveau.vitesse; return vitesseVoix(step.type === 'morceau' ? v : Math.min(1, v + 0.04)); }
  function tempsEcriture(step) { return (1500 + step.mots * etat.niveau.secMot * 1000) * tempo(); }

  function lancer(i) {
    var st = etat.plan.steps;
    if (i >= st.length) return terminerDictee();
    arreter();
    etat.idx = i; etat.joue = true; etat.attente = false;
    var step = st[i];
    if (step.type === 'morceau') etat.dernierMorceau = i;
    majInterface('lecture');
    var texte = (step.annonce ? step.annonce + ' | ' : '') + step.dire;
    step.annonce = null; // l'annonce n'est dite qu'une fois
    parler(texte, vitesse(step), function () { apres(i); });
  }

  function apres(i) {
    var st = etat.plan.steps, step = st[i], suivant = st[i + 1];
    if (!suivant) return terminerDictee();
    etat.idx = i + 1;
    if (step.type === 'morceau') {
      if ($('opt-attente').checked) { etat.joue = false; etat.attente = true; majInterface('attente'); return; }
      majInterface('ecrire');
      etat.timer = setTimeout(function () { lancer(i + 1); }, tempsEcriture(step));
    } else {
      majInterface('lecture');
      etat.timer = setTimeout(function () { lancer(i + 1); }, step.type === 'ecoute' && suivant.type !== 'ecoute' ? 1500 : step.type === 'phrase' ? 1000 : 700);
    }
  }

  function majInterface(mode) {
    var st = etat.plan.steps, cur = st[Math.min(etat.idx, st.length - 1)];
    var morceaux = st.filter(function (s) { return s.type === 'morceau'; });
    var faits = st.slice(0, etat.idx + (mode === 'lecture' ? 0 : 0)).filter(function (s) { return s.type === 'morceau'; }).length;
    var nbPh = etat.plan.phrases.length;
    var e = $('etape'), c = $('consigne'), btn = $('btn-play');
    if (cur.type === 'ecoute') { e.textContent = 'Écoute toute la dictée'; c.textContent = 'Écoute bien, n\'écris pas encore.'; }
    else if (cur.type === 'morceau') { e.textContent = 'Phrase ' + (cur.phrase + 1) + ' sur ' + nbPh; c.textContent = mode === 'ecrire' ? 'Écris ce que tu as entendu ✏️' : mode === 'attente' ? 'Quand tu as fini d\'écrire, appuie sur ▶' : 'Écoute…'; }
    else if (cur.type === 'phrase') { e.textContent = 'Phrase ' + (cur.phrase + 1) + ' sur ' + nbPh; c.textContent = 'Écoute la phrase en entier, puis écris-la morceau par morceau.'; }
    else { e.textContent = 'Relecture'; c.textContent = 'Vérifie ta feuille pendant que j\'écoute avec toi.'; }
    if (mode === 'attente' && st[etat.idx] && st[etat.idx].type !== 'morceau' && st[etat.idx - 1] && st[etat.idx - 1].type === 'morceau') { e.textContent = 'Phrase ' + nbPh + ' sur ' + nbPh; }
    $('barre').style.width = Math.round(100 * faits / Math.max(1, morceaux.length)) + '%';
    var pause = !etat.joue;
    btn.classList.toggle('pause', pause && !etat.attente);
    btn.classList.toggle('ecoute', !pause);
    $('play-ico').textContent = pause ? '▶' : '⏸';
    $('play-txt').textContent = etat.attente ? 'Suite' : pause ? 'Reprendre' : 'Pause';
    btn.setAttribute('aria-label', $('play-txt').textContent);
    if (pause && !etat.attente) c.textContent = 'C\'est en pause. Appuie sur ▶ pour continuer.';
    $('btn-morceau').disabled = etat.dernierMorceau < 0 && cur.type !== 'ecoute';
    $('btn-passer').hidden = cur.type !== 'ecoute';
  }

  $('btn-play').addEventListener('click', function () {
    if (etat.joue) { arreter(); majInterface('pause'); track('pause'); return; }
    deverrouillerVoix();
    lancer(etat.idx);
  });
  // réécouter le morceau : celui en cours de lecture, sinon le dernier lu
  $('btn-morceau').addEventListener('click', function () {
    var st = etat.plan.steps, cur = st[etat.idx];
    var cible = (etat.joue && cur && cur.type !== 'morceau' && etat.timer == null) ? etat.idx : etat.dernierMorceau;
    if (cur && cur.type === 'ecoute') cible = etat.idx;
    if (cible < 0) return;
    track('re-morceau'); lancer(cible);
  });
  // reprendre la phrase : début de la phrase en cours ; un 2e appui rapide remonte à la phrase d'avant
  $('btn-phrase').addEventListener('click', function () {
    var st = etat.plan.steps, ref = st[etat.dernierMorceau >= 0 && st[etat.idx].type === 'morceau' || (st[etat.idx - 1] && st[etat.idx - 1].type === 'morceau' && st[etat.idx].type !== 'morceau') ? etat.dernierMorceau : etat.idx];
    var type = ref.type, ph = ref.phrase, maintenant = Date.now();
    var debut = function (p) { for (var k = 0; k < st.length; k++) if (st[k].type === type && st[k].phrase === p) return k; return -1; };
    var cible = debut(ph);
    if (maintenant - etat.dernierRetour < 3500 && etat.idx <= cible + 1 && ph > 0) cible = debut(ph - 1);
    etat.dernierRetour = maintenant;
    track('re-phrase'); lancer(cible);
  });
  $('btn-passer').addEventListener('click', function () {
    var st = etat.plan.steps; for (var k = 0; k < st.length; k++) if (st[k].type === 'morceau') { track('passer-ecoute'); return lancer(k); }
  });
  $('btn-fin').addEventListener('click', function () { track('fin-anticipee'); terminerDictee(); });

  /* ---------- Correction ---------- */
  function terminerDictee() {
    arreter();
    afficherCorrection();
    // avec un code : la photo de la copie se prend AVANT que l'enfant voie le texte et se corrige
    afficher(iaActive && code() ? 'fin' : 'correction');
    track('fin-' + etat.niveau.id);
    if (window.WGSerie && !dicteeAlbum()) WGSerie.fin($('texte-correction').parentNode); /* série de jours 🔥 (js/serie.js) ; dictée de la banque : dans le message de l'album */
  }
  $('btn-fin-photo').addEventListener('click', function () { track('copie-ouvre-fin'); ouvrirPhoto('copie'); });
  $('btn-fin-seul').addEventListener('click', function () { track('correction-seul'); afficher('correction'); });
  function afficherCorrection() {
    var box = $('texte-correction'); box.innerHTML = '';
    etat.albumFait = false; $('album-fin').innerHTML = ''; $('btn-corrige').hidden = !dicteeAlbum();
    etat.plan.phrases.forEach(function (p, i) {
      var span = document.createElement('span');
      var ec = document.createElement('button');
      ec.type = 'button'; ec.className = 'ecoute-phrase'; ec.textContent = '🔊'; ec.setAttribute('aria-label', 'Écouter la phrase ' + (i + 1));
      ec.addEventListener('click', function () { deverrouillerVoix(); parler(Lecteur.aDire(p, $('opt-ponct').checked), vitesseVoix(etat.niveau.vitesse), function () {}); });
      span.appendChild(ec);
      p.split(' ').forEach(function (w, k) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'mot'; b.textContent = w;
        var cle = i + ':' + k;
        b.addEventListener('click', function () {
          if (etat.fautes[cle]) delete etat.fautes[cle]; else etat.fautes[cle] = w.replace(/[,.;:!?…«»"]/g, '');
          b.classList.toggle('faute', !!etat.fautes[cle]); majScore();
        });
        span.appendChild(b); span.appendChild(document.createTextNode(' '));
      });
      box.appendChild(span);
    });
    majScore();
    majPremium();
    majSuiteJeux();
  }
  /* Fin de dictée : vers les jeux de français et de maths de la même classe (sans prix ; mesure : dictee-fin-vers-francais / -maths) */
  function majSuiteJeux() {
    var bloc = $('suite-jeux'), n = etat.niveau, ok = n && /^(cp|ce1|ce2|cm1|cm2)$/.test(n.id);
    bloc.hidden = !ok; if (!ok) return;
    $('suite-titre').textContent = 'Pour continuer à t\'entraîner en ' + n.nom;
    var utm = '?utm_source=dictee&utm_medium=fin&utm_campaign=' + n.id;
    $('suite-francais').href = 'https://francais.wagramconseil.fr/francais-' + n.id + '.html' + utm;
    $('suite-francais').textContent = '📖 Français ' + n.nom;
    $('suite-maths').href = 'https://maths.wagramconseil.fr/maths-' + n.id + '.html' + utm;
    $('suite-maths').textContent = '🔢 Maths ' + n.nom;
  }
  $('suite-francais').addEventListener('click', function () { track('fin-vers-francais'); });
  $('suite-maths').addEventListener('click', function () { track('fin-vers-maths'); });
  function majScore() {
    var n = Object.keys(etat.fautes).length;
    $('score').textContent = n === 0 ? 'Aucune faute touchée. Bravo si ta feuille est juste ! ⭐' : n + (n > 1 ? ' mots à revoir' : ' mot à revoir') + '. Recopie-les correctement sous ta dictée.';
    if (etat.dictee.id) { var f = store.get('faites', {}); f[etat.dictee.id] = n; store.set('faites', f); }
  }
  $('btn-refaire').addEventListener('click', function () { track('refaire'); afficher('pret'); });
  $('btn-autre').addEventListener('click', function () { if (DICTEES[etat.niveau.id].indexOf(etat.dictee) >= 0) ouvrirNiveau(etat.niveau.id); else afficher('accueil'); });

  /* ---------- Fonctions photo (IA) ---------- */
  var iaActive = typeof IA_URL === 'string' && IA_URL && window.IA;
  $('bloc-lecon').hidden = !iaActive;
  var modePhoto = 'lecon', niveauPhoto = null;
  /* Code d'accès : celui saisi ici, sinon un Pass famille ou classe déjà saisi sur un site de matières (cookie de domaine wg_codes). */
  /* Partage le code saisi ici avec les autres sites (cookie de domaine wg_codes). */
  var partagerCode = function (c) { try { var m = document.cookie.match(/(?:^|; )wg_codes=([^;]*)/), l = m ? decodeURIComponent(m[1]).split('.').filter(Boolean) : []; if (!c) return; if (l.indexOf(c) < 0) l.push(c); document.cookie = 'wg_codes=' + encodeURIComponent(l.join('.')) + (/(^|\.)wagramconseil\.fr$/.test(location.hostname) ? '; domain=.wagramconseil.fr' : '') + '; path=/; max-age=31536000; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : ''); } catch (e) {} };
  function code() {
    var c = store.get('code', ''); if (c) { partagerCode(c); return c; }
    try { var m = document.cookie.match(/(?:^|; )wg_codes=([^;]*)/), l = m ? decodeURIComponent(m[1]).split('.') : [];
      var d = l.filter(function (x) { return /^(PA|CP|C1|C2|M1|M2|D[A-L])-/.test(x); })[0] || ''; if (d) partagerCode(d); return d; } catch (e) { return ''; }
  }

  NIVEAUX.forEach(function (n) {
    var b = boutonNiveau(n, 'mini-b');
    b.addEventListener('click', function () { niveauPhoto = n; majPhotoNiveau(); });
    $('photo-niveaux').appendChild(b);
  });

  /* ---------- Dictée sur des règles choisies ---------- */
  var reglesNiveau = null, reglesChoisies = {}, reglesEtoiles = store.get('etoiles', 2);
  NIVEAUX.forEach(function (n) {
    var b = boutonNiveau(n, 'mini-b');
    b.addEventListener('click', function () { reglesNiveau = n; reglesChoisies = {}; dessinerRegles(); });
    $('regles-niveaux').appendChild(b);
  });
  function dessinerRegles() {
    Array.prototype.forEach.call($('regles-niveaux').children, function (c) { c.classList.toggle('on', c.dataset.niv === reglesNiveau.id); });
    var box = $('regles-liste'); box.innerHTML = '';
    THEMES.forEach(function (t) {
      var l = REGLES.filter(function (r) { return r.theme === t.id && r.classes.indexOf(reglesNiveau.id) >= 0; });
      if (!l.length) return;
      var h = document.createElement('p'); h.className = 'petit-titre'; h.textContent = t.nom; box.appendChild(h);
      var g = document.createElement('div'); g.className = 'puces';
      l.forEach(function (r) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'puce'; b.textContent = r.nom;
        b.setAttribute('aria-pressed', reglesChoisies[r.id] ? 'true' : 'false');
        b.addEventListener('click', function () {
          if (reglesChoisies[r.id]) delete reglesChoisies[r.id]; else reglesChoisies[r.id] = r;
          b.setAttribute('aria-pressed', reglesChoisies[r.id] ? 'true' : 'false'); majBoutonRegles();
        });
        g.appendChild(b);
      });
      box.appendChild(g);
    });
    Array.prototype.forEach.call($('regles-etoiles').children, function (b) { b.setAttribute('aria-checked', String(+b.dataset.e === reglesEtoiles)); });
    $('regles-resultat').innerHTML = '';
    majBoutonRegles();
  }
  function majBoutonRegles() {
    var n = Object.keys(reglesChoisies).length;
    $('btn-regles-go').disabled = !n;
    $('btn-regles-go').textContent = n ? '✨ Créer ma dictée (' + n + (n > 1 ? ' règles)' : ' règle)') : 'Touche au moins une règle';
  }
  Array.prototype.forEach.call($('regles-etoiles').children, function (b) {
    b.addEventListener('click', function () { reglesEtoiles = +b.dataset.e; store.set('etoiles', reglesEtoiles); dessinerRegles(); });
  });
  function ouvrirRegles(n) {
    var utilisees = store.get('regles-faites', 0) + store.get('lecons', 0); // 3 dictées IA offertes au total (leçon + règles)
    if (!code() && utilisees >= LECONS_OFFERTES) { afficher('accueil'); return demanderCode($('bloc-lecon'), 'Tu as utilisé tes ' + LECONS_OFFERTES + ' dictées offertes.'); }
    if (!reglesNiveau || (n && n !== reglesNiveau)) { reglesNiveau = n || etat.niveau || NIVEAUX[2]; reglesChoisies = {}; }
    dessinerRegles(); track('regles-ouvre'); afficher('regles');
  }
  $('btn-regles').addEventListener('click', function () { ouvrirRegles(null); });
  $('btn-regles-niveau').addEventListener('click', function () { ouvrirRegles(etat.niveau); });
  $('btn-regles-go').addEventListener('click', function () {
    var choix = Object.keys(reglesChoisies).map(function (k) { return reglesChoisies[k]; });
    if (!choix.length) return;
    var btn = this; btn.disabled = true; $('regles-attente').hidden = false; $('regles-resultat').innerHTML = '';
    var n = reglesNiveau, e = reglesEtoiles;
    IA.appeler('regles', { regles: choix.map(function (r) { return r.dire; }), etoiles: e, niveau: n.nom, code: code() }).then(function (r) {
      $('regles-attente').hidden = true; btn.disabled = false;
      if (!code()) store.set('regles-faites', store.get('regles-faites', 0) + 1);
      var d = nouvelleDictee({ titre: r.titre, texte: r.texte, regles: choix.map(function (x) { return x.nom; }) }, n, 'regles');
      d.etoiles = e; var mes = mesDictees(); if (mes.length) { mes[mes.length - 1].etoiles = e; store.set('mes', mes); }
      track('regles-ok-' + choix.length + '-' + e);
      $('regles-resultat').innerHTML = '<div class="card"><h2>Ta dictée est prête ✓</h2><p>« ' + echap(d.t) + ' » ' + '⭐⭐⭐'.slice(0, e) +
        '<br><small class="muted">Elle travaille : ' + echap(d.regles.join(', ')) + '</small></p>' +
        '<button class="gros principal" type="button" id="go-regles">▶ Faire cette dictée</button>' +
        '<details><summary class="muted">Voir le texte (pour les parents)</summary><p>' + echap(d.x) + '</p></details></div>';
      $('go-regles').addEventListener('click', function () { preparer(d, n); });
      $('regles-resultat').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }).catch(function (err) {
      $('regles-attente').hidden = true; btn.disabled = false;
      alerteDans($('regles-resultat'), IA.message(err));
    });
  });

  /* La dictée tirée de la leçon est écrite, lue et corrigée au niveau de la classe : tant qu'elle n'est pas choisie, pas de photo. */
  function majPhotoNiveau() {
    Array.prototype.forEach.call($('photo-niveaux').children, function (c) { c.classList.toggle('on', !!niveauPhoto && c.dataset.niv === niveauPhoto.id); });
    var sans = modePhoto === 'lecon' && !niveauPhoto;
    $('photo-input').disabled = sans; $('photo-input').parentNode.classList.toggle('inactif', sans);
    $('photo-niveau-aide').hidden = !sans;
  }
  function ouvrirPhoto(mode) {
    modePhoto = mode;
    $('photo-titre').textContent = mode === 'lecon' ? 'Ma leçon en photo' : 'Ma copie en photo';
    $('photo-aide').textContent = mode === 'lecon' ? 'Pose la leçon à plat, bien éclairée, et prends-la en entier. Pas de visage sur la photo.' : 'Pose ta feuille à plat, bien éclairée. Cache ton nom si tu l\'as écrit.';
    $('photo-niveau-bloc').hidden = mode !== 'lecon';
    $('photo-retour').setAttribute('data-nav', mode === 'lecon' ? 'accueil' : 'correction');
    $('photo-retour').textContent = mode === 'lecon' ? '← Accueil' : '← Voir le texte de la dictée';
    // la classe : celle choisie sur un autre jeu Wagram (cookie wg_classe), sinon la dernière utilisée ; sinon on la demande
    if (mode === 'lecon' && !niveauPhoto) {
      var mc = document.cookie.match(/(?:^|; )wg_classe=(CP|CE1|CE2|CM1|CM2)(?:;|$)/);
      niveauPhoto = (mc && niveauParId[mc[1].toLowerCase()]) || etat.niveau || null;
    }
    majPhotoNiveau();
    $('photo-apercu').hidden = true; $('photo-erreur').hidden = true; $('photo-resultat').innerHTML = ''; $('photo-input').value = '';
    afficher('photo');
  }
  $('btn-lecon').addEventListener('click', function () {
    var utilisees = store.get('lecons', 0) + store.get('regles-faites', 0); // 3 dictées IA offertes au total (leçon + règles)
    if (!code() && utilisees >= LECONS_OFFERTES) { afficher('accueil'); return demanderCode($('bloc-lecon'), 'Tu as utilisé tes ' + LECONS_OFFERTES + ' dictées offertes.'); }
    track('lecon-ouvre'); ouvrirPhoto('lecon');
  });

  $('photo-input').addEventListener('change', function () {
    var f = this.files && this.files[0]; if (!f) return;
    $('photo-erreur').hidden = true; $('photo-resultat').innerHTML = '';
    IA.reduire(f).then(function (img) {
      $('photo-apercu').src = img; $('photo-apercu').hidden = false;
      $('photo-attente').hidden = false;
      var req = modePhoto === 'lecon'
        ? IA.appeler('lecon', { image: img, niveau: niveauPhoto.nom, code: code() })
        : IA.appeler('corriger', { image: img, texte: etat.dictee.x, niveau: etat.niveau.nom, code: code() });
      return req.then(function (r) { $('photo-attente').hidden = true; modePhoto === 'lecon' ? resultatLecon(r) : resultatCopie(r); });
    }).catch(function (e) {
      $('photo-attente').hidden = true;
      $('photo-erreur').hidden = false; $('photo-erreur').textContent = IA.message(e);
      track('ia-erreur-' + (e && e.code || 'x'));
    });
  });

  function nouvelleDictee(r, n, origine) {
    var d = { id: 'perso-' + Date.now(), t: r.titre || 'Ma dictée', x: r.texte, niveau: n.id, origine: origine, regles: r.regles || [] };
    var mes = mesDictees(); mes.push(d); store.set('mes', mes.slice(-30)); rafraichirMes();
    return d;
  }
  function resultatLecon(r) {
    if (!code()) store.set('lecons', store.get('lecons', 0) + 1);
    var d = nouvelleDictee(r, niveauPhoto, 'lecon');
    track('lecon-ok');
    var box = $('photo-resultat');
    box.innerHTML = '<div class="card"><h2>Ta dictée est prête ✓</h2><p>« ' + echap(d.t) + ' »' + (d.regles.length ? '<br><small class="muted">Elle travaille : ' + echap(d.regles.join(', ')) + '</small>' : '') + '</p>' +
      '<button class="gros principal" type="button" id="go-lecon">▶ Faire cette dictée</button>' +
      (r.surlignes && r.surlignes.length ? '<p><small class="muted">Mots surlignés travaillés en priorité : ' + echap(r.surlignes.join(', ')) + '</small></p>' : '') +
      '<details><summary class="muted">Voir le texte (pour les parents)</summary><p>' + echap(d.x) + '</p></details></div>';
    $('go-lecon').addEventListener('click', function () { preparer(d, niveauPhoto); });
  }

  function majPremium() {
    var bloc = $('bloc-premium'); bloc.hidden = !iaActive; if (!iaActive) return;
    var box = $('premium-actions'); box.innerHTML = '';
    if (!code()) return demanderCode(box);
    if (etat.adaptee) {
      var pr = document.createElement('div'); pr.className = 'alerte';
      pr.innerHTML = '<b>✏️ Ta dictée sur tes erreurs est prête :</b> « ' + echap(etat.adaptee.t) + ' »';
      var go = document.createElement('button'); go.type = 'button'; go.className = 'gros principal'; go.textContent = '▶ Faire la dictée sur mes erreurs';
      var ad = etat.adaptee, nv = etat.niveau;
      go.addEventListener('click', function () { track('adaptee-depuis-correction'); preparer(ad, nv); });
      box.appendChild(pr); box.appendChild(go);
    }
    var b = document.createElement('button'); b.type = 'button'; b.className = 'gros principal'; b.textContent = '📷 Photographier ma copie';
    b.addEventListener('click', function () { track('copie-ouvre'); ouvrirPhoto('copie'); });
    box.appendChild(b);
    var mots = Object.keys(etat.fautes).map(function (k) { return etat.fautes[k]; });
    if (mots.length) {
      var a = document.createElement('button'); a.type = 'button'; a.className = 'gros secondaire'; a.textContent = '✏️ Nouvelle dictée sur les mots que j\'ai touchés';
      a.addEventListener('click', function () { adapter(mots.map(function (m) { return { attendu: m }; }), a); });
      box.appendChild(a);
    }
  }

  function resultatCopie(r) {
    track('copie-ok');
    var fautes = r.fautes || [], box = $('photo-resultat');
    var n = noteCopie(fautes.length, etat.niveau.id);
    track('note-' + n.note + '-sur-' + n.sur);
    var html = '<div class="note-carte"><div class="note-chiffre"><b>' + n.note + '</b><span>/' + n.sur + '</span></div>' +
      '<div class="note-etoiles" aria-hidden="true">' + n.etoiles + '</div><p class="note-message">' + echap(n.message) + '</p></div>';
    html += '<div class="card apres-note"><h2>' + (fautes.length ? fautes.length + (fautes.length > 1 ? ' fautes trouvées' : ' faute trouvée') : 'Aucune faute trouvée ⭐') + '</h2>';
    fautes.forEach(function (f) { html += '<div class="faute-ligne"><s>' + echap(f.ecrit || '…') + '</s> → <b>' + echap(f.attendu) + '</b>' + (f.regle ? '<br><small>' + echap(f.regle) + '</small>' : '') + '</div>'; });
    html += '<p class="muted">Le site peut se tromper en lisant ton écriture : vérifie avec le texte.</p>';
    // la dictée adaptée se prépare tout de suite, pendant que l'enfant lit ses erreurs
    if (fautes.length) html += '<div id="adaptee"><p class="attente"><span class="spin"></span> Je prépare une nouvelle dictée sur tes erreurs…</p></div>';
    html += '<button class="gros secondaire" type="button" id="go-texte">📖 Voir le texte et corriger au stylo rouge</button>';
    html += '</div>';
    box.innerHTML = html;
    finAlbum(fautes.length, box.querySelector('.note-carte'));
    $('go-texte').addEventListener('click', function () { afficher('correction'); });
    if (fautes.length) preparerAdaptee(fautes);
  }

  /* Note ludique : sur 10 du CP au CE1, sur 20 du CE2 au CM2 ; 1 point par faute (choix de Matthieu, 01/12). */
  function noteCopie(nb, niveau) {
    var sur = (niveau === 'cp' || niveau === 'ce1') ? 10 : 20;
    var note = Math.max(0, sur - nb);
    var r = note / sur;
    var MSG = r === 1 ? ['Zéro faute ! L\'orthographe n\'a plus de secret pour toi ! 🏆', 'Parfait ! Même la maîtresse serait épatée ! 🌟', 'Aucune faute, bravo ! Quel beau travail ! 🎉']
      : r >= 0.8 ? ['Super travail ! Il ne manque presque rien. 💪', 'Très bien ! Encore un petit effort et c\'est parfait. ✨']
      : r >= 0.5 ? ['C\'est bien ! Regarde tes erreurs, tu vas progresser vite. 👍', 'Pas mal du tout ! Chaque dictée te fait progresser. 🚀']
      : ['Courage ! On apprend en se trompant. La prochaine sera meilleure ! 🌱', 'Ne lâche rien ! Tes erreurs vont t\'aider à progresser. 💛'];
    return { note: note, sur: sur, etoiles: r === 1 ? '⭐⭐⭐' : r >= 0.8 ? '⭐⭐' : r >= 0.5 ? '⭐' : '🌱', message: MSG[Math.floor(Math.random() * MSG.length)] };
  }

  function preparerAdaptee(fautes) {
    var zone = $('adaptee'), source = etat.dictee, niv = etat.niveau;
    IA.appeler('adapter', { fautes: fautes, texte: source.x, niveau: niv.nom, code: code() }).then(function (r) {
      var d = nouvelleDictee(r, niv, 'erreurs'); track('adapter-auto-ok');
      if (etat.dictee !== source) return; // l'enfant est déjà passé à autre chose : la dictée reste dans « Mes dictées »
      etat.adaptee = d; majPremium(); // elle apparaît aussi sous le texte, quand il a fini de se corriger
      zone.innerHTML = '<div class="alerte"><b>✏️ Ta nouvelle dictée est prête :</b> « ' + echap(d.t) + ' ». Elle insiste sur tes erreurs.</div>' +
        '<button class="gros principal" type="button" id="go-adaptee">▶ Faire cette dictée</button>';
      $('go-adaptee').addEventListener('click', function () { preparer(d, niv); });
    }).catch(function (e) {
      zone.innerHTML = '<button class="gros principal" type="button" id="go-adapter">✏️ Nouvelle dictée sur mes erreurs</button>';
      alerteDans(zone, IA.message(e));
      $('go-adapter').addEventListener('click', function () { adapter(fautes, this); });
    });
  }

  function adapter(fautes, bouton) {
    bouton.disabled = true; var t = bouton.textContent; bouton.textContent = 'Je prépare ta dictée…';
    IA.appeler('adapter', { fautes: fautes, texte: etat.dictee.x, niveau: etat.niveau.nom, code: code() }).then(function (r) {
      var d = nouvelleDictee(r, etat.niveau, 'erreurs'); track('adapter-ok'); preparer(d, etat.niveau);
    }).catch(function (e) { bouton.disabled = false; bouton.textContent = t; alerteDans(bouton.parentNode, IA.message(e)); });
  }

  function demanderCode(box, raison) {
    track('offre-vue-' + (raison ? 'lecon' : 'correction')); // exposition à l'offre payante (tunnel : offre vue → clic-achat → achat-ok)
    var div = document.createElement('div');
    div.innerHTML = (raison ? '<p><b>' + echap(raison) + '</b></p>' : '') +
      '<p>Avec un code : dictées sur ta leçon sans limite, correction par photo et dictées sur tes erreurs.</p>' +
      (ACHAT_EN_LIGNE ? '<button class="gros principal" type="button" id="lien-achat">Obtenir un code à vie (' + PRICE_LABEL + ')</button><p class="muted petit">Paiement sécurisé. Le code s\'affiche juste après le paiement. <a href="legal.html#cgv">Conditions</a></p>' : '<p class="muted">Bientôt disponible.</p>') +
      '<div class="zone-pack"></div>' +
      '<p><b>Le meilleur choix : le <a href="https://geographie.wagramconseil.fr/france.html?offre=pass" onclick="window.track&&track(\'clic-pass-dictee\')">Pass famille</a>, ' + (Date.now() < Date.parse('2027-01-04T00:00:00+01:00') ? '9,99 € au lieu de 19,99 € (offre de Noël, jusqu\'au 3 janvier),' : '19,99 €') + ' pour tous nos jeux et toutes les classes</b> (' + (PACK_NOEL ? '10 € de plus que le pack de Noël : ' : '') + 'Ma dictée, Tables Express, maths, français, anglais, sciences, carte de France et frise d\'histoire).</p>' +
      '<div class="ligne-code"><input id="saisie-code" placeholder="J\'ai un code" autocomplete="off" autocapitalize="characters"><button class="secondaire" type="button" id="ok-code">OK</button></div>';
    box.appendChild(div);
    ajouterPack(div.querySelector('.zone-pack'));
    var l = $('lien-achat'); if (l) l.addEventListener('click', function () {
      track('clic-achat'); l.disabled = true; l.textContent = 'Ouverture du paiement…';
      IA.appeler('acheter', {}).then(function (r) { store.set('paiement', r.paiement); location.href = r.url; })
        .catch(function (e) { l.disabled = false; l.textContent = 'Obtenir un code à vie (' + PRICE_LABEL + ')'; alerteDans(div, IA.message(e)); });
    });
    $('ok-code').addEventListener('click', function () {
      var c = $('saisie-code').value.trim().toUpperCase().replace(/\s+/g, '');
      if (!/^(DI|PA|CP|C1|C2|M1|M2|D[A-L])-?[A-Z0-9]{4,}-?[A-Z0-9]{4,}$/.test(c)) return alerteDans(div, 'Ce code ne ressemble pas à un code Ma dictée (il commence par DI-, par PA- pour le Pass famille, ou par CP-, C1-, C2-, M1-, M2- pour un Pass classe).');
      IA.appeler('code', { code: c }).then(function () { store.set('code', c); partagerCode(c); track('code-ok'); div.remove(); majPremium(); $('bloc-lecon').hidden = false; })
        .catch(function (e) { alerteDans(div, IA.message(e)); });
    });
  }
  /* Pack de Noël : un paiement, deux codes (Ma dictée affiché au retour, Tables Express envoyé par mail) */
  function ajouterPack(zone) {
    if (!PACK_NOEL || !zone) return;
    var b = document.createElement('button'); b.className = 'gros secondaire'; b.type = 'button';
    b.textContent = '🎄 Pack de Noël : Dictée + Tables Express (' + PACK_LABEL + ')';
    b.addEventListener('click', function () { track('clic-pack'); b.hidden = true; formulairePack(zone); });
    zone.appendChild(b);
  }
  function formulairePack(zone) {
    var f = document.createElement('form'); f.noValidate = true; // message d'erreur maison, identique sur tous les appareils
    f.innerHTML = '<p>Un seul paiement, deux codes à vie : Ma dictée (affiché juste après le paiement) et Tables Express (envoyé par mail).</p>' +
      '<div class="ligne-code"><input id="pack-nom" placeholder="Prénom et nom" autocomplete="name"></div>' +
      '<div class="ligne-code"><input id="pack-mail" type="email" placeholder="Adresse mail" autocomplete="email"></div>' +
      '<button class="gros principal" type="submit">Payer ' + PACK_LABEL + '</button>';
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var nom = f.querySelector('#pack-nom').value.trim(), mail = f.querySelector('#pack-mail').value.trim();
      if (nom.length < 3 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) return alerteDans(f, 'Écris ton prénom, ton nom et une adresse mail valide.');
      var btn = f.querySelector('button'); btn.disabled = true; btn.textContent = 'Ouverture du paiement…'; track('clic-achat-pack');
      IA.appeler('acheter_pack', { nom: nom, mail: mail }).then(function (r) { store.set('paiement', r.paiement); location.href = r.url; })
        .catch(function (err) { btn.disabled = false; btn.textContent = 'Payer ' + PACK_LABEL; alerteDans(f, IA.message(err)); });
    });
    zone.appendChild(f);
  }
  /* Pack de Noël : proposé seulement dans l'offre (fin des essais gratuits), pas sur l'accueil (consigne de Matthieu du 02/12/2026 : prix discrets) */

  function alerteDans(box, msg) { var p = document.createElement('p'); p.className = 'alerte'; p.textContent = msg; box.appendChild(p); setTimeout(function () { p.remove(); }, 8000); }

  function echap(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]; }); }

  Array.prototype.forEach.call(document.querySelectorAll('.js-mail'), function (a) { a.href = 'mailto:' + CONTACT_EMAIL; });
  /* Retour de la page de paiement : on récupère le code et on l'affiche */
  function retourAchat(essai) {
    var id = store.get('paiement', ''); if (!id) return;
    var box = $('achat-retour'); box.hidden = false;
    box.innerHTML = '<p class="attente"><span class="spin"></span> Je vérifie ton paiement…</p>';
    IA.appeler('retour', { paiement: id }).then(function (r) {
      if (r.attente) { if (essai < 8) return setTimeout(function () { retourAchat(essai + 1); }, 4000); box.innerHTML = '<p>Le paiement est encore en cours. Recharge la page dans une minute.</p>'; return; }
      store.set('code', r.code); partagerCode(r.code); store.set('paiement', ''); track('achat-ok');
      box.innerHTML = '<h2>Merci ! Voici ton code ⭐</h2><p class="code-achat">' + echap(r.code) + '</p><p>Il est déjà enregistré sur cet appareil. <b>Note-le</b> pour l\'utiliser sur un autre téléphone ou une tablette.</p>' +
        (r.pack ? '<p>🎄 Ton code <b>Tables Express</b> arrive par mail dans quelques minutes (regarde dans les courriers indésirables). Il se tape sur jeux.wagramconseil.fr.</p>' : '');
      $('bloc-lecon').hidden = !iaActive;
    }).catch(function (e) {
      if (e.code === 'non_paye') { store.set('paiement', ''); box.innerHTML = '<p>Le paiement n\'a pas abouti : rien n\'a été débité. Tu peux réessayer quand tu veux.</p>'; return; }
      box.innerHTML = '<p>' + echap(IA.message(e)) + ' Si tu as payé, écris-nous à ' + echap(CONTACT_EMAIL) + ' : on t\'envoie ton code.</p>';
    });
  }
  if (/[?&]achat=1/.test(location.search) && iaActive) retourAchat(0);

  rafraichirMes();
  var rechercheInitiale = location.search, classeDemandee = /[?&]classe=([a-z0-9]+)/.exec(rechercheInitiale);
  try { history.replaceState({ ecran: 'accueil' }, '', location.pathname); } catch (e) {}
  // lien direct vers une classe depuis les pages dictee-<classe>.html : ?classe=ce1
  if (classeDemandee && niveauParId[classeDemandee[1]] && !/[?&]achat=1/.test(rechercheInitiale)) ouvrirNiveau(classeDemandee[1]);
  // lien direct vers une dictée précise (page dictee-de-noel.html) : ?classe=ce2&d=6 (numéro dans la liste de la classe, à partir de 1)
  var dictDemandee = /[?&]d=(\d+)/.exec(rechercheInitiale);
  if (classeDemandee && niveauParId[classeDemandee[1]] && dictDemandee && DICTEES[classeDemandee[1]][+dictDemandee[1] - 1] && !/[?&]achat=1/.test(rechercheInitiale)) { track('lien-dictee-' + classeDemandee[1] + '-' + dictDemandee[1]); preparer(DICTEES[classeDemandee[1]][+dictDemandee[1] - 1], niveauParId[classeDemandee[1]]); }
  // « Essayer avec ma leçon » depuis une page de classe : ?classe=ce1&lecon=1 ouvre directement la photo de leçon (ou l'offre si les dictées offertes sont utilisées)
  if (classeDemandee && niveauParId[classeDemandee[1]] && /[?&]lecon=1/.test(rechercheInitiale) && iaActive) { niveauPhoto = niveauParId[classeDemandee[1]]; track('lecon-depuis-page'); $('btn-lecon').click(); }
  if (!document.body.dataset.ecran) { document.body.dataset.ecran = 'accueil'; majAlbum(); }
  window.__dictee = etat; // pour les tests
  var lt = $('lien-tables'); if (lt) lt.addEventListener('click', function () { track('clic-site-tables'); });
})();

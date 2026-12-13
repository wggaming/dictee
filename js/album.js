/* Album de Ma dictée (12/12/2026, Matthieu : « je veux qu'il y ait une harmonie dans les jeux et la présentation », « pensée sur téléphone et tablette »).
   Les mêmes enfants (« Qui joue ? »), autocollants et image cadeau que les jeux de maths, français, anglais, sciences, la carte et la frise
   (js/commun.js et js/fidelite.js, copies des autres dépôts). Un album par classe : une dictée de la banque = un autocollant, gagné sans faute.
   Pas de badge éclair : une dictée ne se fait pas vite. Pas de chrono, pas de hasard dans les récompenses.
   Les dictées faites avant l'album (dictee.faites, sur cet appareil) sont reprises une fois pour l'enfant qui joue.
   Chargé après js/dictees.js, js/commun.js et js/fidelite.js, avant js/app.js. */
(function () {
  'use strict';
  var W = window.WG, F = window.WGF; if (!W || !F || !window.DICTEES || !window.NIVEAUX) return;
  W.du = function (n) { return 'du ' + n; };
  var ateliers = [];
  NIVEAUX.forEach(function (n) {
    (DICTEES[n.id] || []).forEach(function (d, i) { ateliers.push({ id: n.id + '-' + (i + 1), niv: n.nom, titre: d.t, emoji: '📝', cls: n.id, i: i }); });
  });
  var M = {
    id: 'album-dictee', site: 'dictee', deNom: 'de dictées', sansDefi: true, sansEclair: true, teinte: ['#3d6cff', '#9b6bff'],
    mot: { s: 'dictée', p: 'dictées', r: 'faite' }, aide: 'Une dictée sans faute = un animal pour ton album.', ateliers: ateliers
  };
  function atelier(id) { return ateliers.filter(function (a) { return a.id === id; })[0]; }
  function data() { var d = W.data(M.id); d.best = d.best || {}; return d; }
  /* étoiles d'une dictée : sans faute = 3 (autocollant), 1 ou 2 fautes = 2, plus = 1 */
  function etoiles(fautes) { return fautes <= 0 ? 3 : fautes <= 2 ? 2 : 1; }
  function best(id) { return +data().best[id] || 0; }

  (function reprise() { /* une seule fois par appareil : l'enfant qui joue récupère les dictées déjà faites */
    try {
      if (localStorage.getItem('dictee.album-repris')) return;
      var f = JSON.parse(localStorage.getItem('dictee.faites') || '{}'), d = data(), modif = false;
      Object.keys(f).forEach(function (id) { var e = etoiles(+f[id] || 0); if (atelier(id) && e > (+d.best[id] || 0)) { d.best[id] = e; modif = true; } });
      if (modif) W.save(M.id, d);
      localStorage.setItem('dictee.album-repris', '1');
    } catch (e) {}
  })();

  var ici = null, NIV = '';
  function lancer(id) { var a = atelier(id); if (a && ici) ici(a.cls, a.i); }
  /* la ligne de la classe : 📒 Mon album · 🐾 n/16 · 🔥 */
  function ligne(avant, lancerIci, niv) {
    if (lancerIci) ici = lancerIci;
    if (niv) NIV = niv;
    var z = document.getElementById('fid-zone');
    if (!NIV) { if (z) z.remove(); return; }
    if (!z) { z = document.createElement('div'); z.id = 'fid-zone'; }
    if (z.nextSibling !== avant) avant.parentNode.insertBefore(z, avant);
    z.innerHTML = F.ligne(M, NIV, data());
    F.brancher(z, M, NIV, data(), lancer);
  }
  /* fin d'une dictée de la banque : renvoie le HTML (autocollant, série, prénom) à mettre sous le score */
  function fin(id, fautes) {
    var a = atelier(id); if (!a) return '';
    var e = etoiles(fautes), d = data(), avant = +d.best[id] || 0;
    if (e > avant) { d.best[id] = e; W.save(M.id, d); }
    return F.fin({ M: M, niv: a.niv, mode: 'atelier', a: a, sc: 0, n: 1, e: e, avant: avant, rec: 0 });
  }
  function brancherFin(racine, ok) { F.brancherFin(racine, ok, lancer); }

  window.WGA = { M: M, ligne: ligne, fin: fin, brancherFin: brancherFin, best: best, etoiles: etoiles };
})();

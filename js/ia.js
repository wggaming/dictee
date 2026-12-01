/* Appels au service IA (Cloudflare Worker, voir worker/worker.js) et préparation des photos. */
(function () {
  'use strict';
  function Erreur(code, msg) { var e = new Error(msg || code); e.code = code; return e; }

  /* Réduit la photo (1600 px max, JPEG) : envoi plus rapide et moins de calcul côté IA. */
  function reduire(fichier) {
    return new Promise(function (ok, ko) {
      var url = URL.createObjectURL(fichier), img = new Image();
      img.onload = function () {
        var max = 1600, w = img.naturalWidth, h = img.naturalHeight, r = Math.min(1, max / Math.max(w, h));
        var c = document.createElement('canvas'); c.width = Math.round(w * r); c.height = Math.round(h * r);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = function () { URL.revokeObjectURL(url); ko(Erreur('image')); };
      img.src = url;
    });
  }

  function appeler(action, donnees) {
    var corps = Object.assign({ action: action }, donnees);
    var ctrl = window.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { if (ctrl) ctrl.abort(); }, 90000);
    return fetch(IA_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps), signal: ctrl && ctrl.signal })
      .then(function (r) { return r.json().catch(function () { return { erreur: 'serveur' }; }); }, function () { throw Erreur('reseau'); })
      .then(function (d) { clearTimeout(t); if (!d || d.erreur) throw Erreur(d && d.erreur || 'serveur'); return d; },
            function (e) { clearTimeout(t); throw e; });
  }

  var MSG = {
    quota: 'Le service photo a beaucoup servi aujourd\'hui. Réessaie demain matin !',
    limite: 'Tu as utilisé toutes tes photos pour aujourd\'hui. Reviens demain !',
    code: 'Ce code n\'est pas reconnu. Vérifie-le dans le mail reçu après l\'achat.',
    code_requis: 'Il faut un code pour utiliser cette fonction.',
    pas_lecon: 'Je ne trouve pas de leçon sur cette photo. Prends la page en entier, bien à plat et éclairée.',
    illisible: 'Je n\'arrive pas à lire la photo. Reprends-la bien à plat, avec plus de lumière.',
    image: 'Cette image ne s\'ouvre pas. Reprends la photo.',
    donnees: 'Vérifie ton prénom, ton nom et ton adresse mail.',
    non_paye: 'Le paiement n\'a pas abouti.',
    reseau: 'Pas de connexion internet ? Vérifie et réessaie.',
    serveur: 'Le service photo a eu un souci. Réessaie dans un instant.'
  };
  function message(e) { return MSG[e && e.code] || MSG.serveur; }

  window.IA = { reduire: reduire, appeler: appeler, message: message };
})();

/* Découpe d'un texte de dictée en phrases et en morceaux, et texte à prononcer (ponctuation dite à voix haute).
   Fonctions pures, testées par test/lecteur.test.js. */
(function (root) {
  var PONCT = { ',': 'virgule', '.': 'point', '!': 'point d\'exclamation', '?': 'point d\'interrogation',
    ':': 'deux points', ';': 'point-virgule', '…': 'points de suspension', '«': 'ouvrez les guillemets', '»': 'fermez les guillemets' };

  function nettoyer(t) {
    return String(t || '').replace(/[’`]/g, '\'').replace(/\s+/g, ' ').replace(/\.\.\./g, '…').trim();
  }

  function phrases(t) {
    t = nettoyer(t);
    if (!t) return [];
    var out = t.match(/[^.!?…]+(?:[.!?…]+\s*»?|$)/g) || [t];
    return out.map(function (s) { return s.trim(); }).filter(Boolean);
  }

  function mots(s) { return s.split(' ').filter(Boolean); }

  /* Coupe une phrase en morceaux : d'abord aux virgules, points-virgules et deux points,
     puis les morceaux trop longs en groupes de mots équilibrés (au plus `max` mots). */
  function morceaux(phrase, max) {
    max = max || 5;
    var parts = phrase.match(/[^,;:]+(?:[,;:]|$)/g) || [phrase];
    var out = [];
    parts.forEach(function (p) {
      var w = mots(p.trim());
      if (!w.length) return;
      // un morceau d'un seul mot (ex. « Soudain, ») reste seul : c'est naturel à l'oral
      var n = Math.ceil(w.length / max), taille = Math.ceil(w.length / n);
      for (var i = 0; i < w.length; i += taille) out.push(w.slice(i, i + taille).join(' '));
    });
    // un dernier morceau d'un ou deux mots sans ponctuation forte est recollé au précédent s'il reste court
    for (var j = out.length - 1; j > 0; j--) {
      var cur = mots(out[j]), prev = mots(out[j - 1]);
      if (cur.length <= 1 && !/[,;:]$/.test(out[j - 1]) && prev.length + cur.length <= max + 1) {
        out[j - 1] = out[j - 1] + ' ' + out[j]; out.splice(j, 1);
      }
    }
    return out;
  }

  /* Texte prononcé : la ponctuation est dite en toutes lettres si `direPonct` est vrai. */
  function aDire(morceau, direPonct) {
    var s = morceau.replace(/\s*-\s*/g, function (m) { return m.trim() === '-' && /\s/.test(m) ? ', ' : '-'; });
    if (!direPonct) return s.replace(/[«»]/g, '').trim();
    s = s.replace(/…/g, ' … ').replace(/([,.!?:;«»])/g, ' $1 ');
    return s.split(/\s+/).filter(Boolean).map(function (w) {
      if (w === '…') return ', ' + PONCT['…'] + ',';
      return PONCT[w] ? ', ' + PONCT[w] + ',' : w;
    }).join(' ').replace(/\s+,/g, ',').replace(/,\s*,/g, ',').replace(/^,\s*/, '').replace(/,$/, '').trim();
  }

  /* Plan complet de lecture : écoute du texte entier, puis dictée morceau par morceau, puis relecture. */
  function plan(texte, opts) {
    opts = opts || {};
    var ps = phrases(texte), steps = [];
    ps.forEach(function (p, i) { steps.push({ type: 'ecoute', phrase: i, texte: p, dire: aDire(p, false) }); });
    ps.forEach(function (p, i) {
      var ms = morceaux(p, opts.max || 5);
      ms.forEach(function (m, k) {
        steps.push({ type: 'morceau', phrase: i, morceau: k, nbMorceaux: ms.length, texte: m, mots: mots(m).length, dire: aDire(m, opts.ponct !== false) });
      });
    });
    ps.forEach(function (p, i) { steps.push({ type: 'relecture', phrase: i, texte: p, dire: aDire(p, false) }); });
    return { phrases: ps, steps: steps };
  }

  var api = { nettoyer: nettoyer, phrases: phrases, morceaux: morceaux, aDire: aDire, plan: plan };
  if (typeof module !== 'undefined') module.exports = api; else root.Lecteur = api;
})(this);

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

  /* Petits mots qui se lisent d'un seul souffle avec le mot suivant (déterminants, pronoms sujets, prépositions,
     auxiliaires, adjectifs placés devant le nom, nombres) : une coupure juste après eux sonne faux et casse les liaisons. */
  var LIES = ('le la les l un une des du de d au aux à en et ou mais ni ce cet cette ces mon ma mes ton ta tes son sa ses notre nos votre vos leur leurs ' +
    'je j tu il elle on nous vous ils elles me m te t se s ne n y qui que qu dont ' +
    'dans sur sous avec sans pour par chez vers entre contre avant après depuis pendant devant derrière près loin ' +
    'ai as a avons avez ont avait avaient avais avions aviez suis es est sommes êtes sont était étaient étais étions étiez ' +
    'petit petite petits petites grand grande grands grandes gros grosse bon bonne bons bonnes beau bel belle beaux belles ' +
    'vieux vieil vieille nouveau nouvel nouvelle joli jolie jolis jolies mauvais long longue ' +
    'tout toute tous toutes chaque plusieurs quelques très trop plus moins si aussi ' +
    'deux trois quatre cinq six sept huit neuf dix onze douze vingt cent mille').split(' ');
  function lie(m) {
    if (!m || /[,;:.!?…»]$/.test(m)) return false;
    m = m.toLowerCase().replace(/^«/, '');
    return LIES.indexOf(m) >= 0 || /'$/.test(m);
  }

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
      var n = Math.ceil(w.length / max), taille = Math.ceil(w.length / n), cuts = [];
      for (var i = taille; i < w.length; i += taille) cuts.push(i);
      // groupes de souffle : on ne coupe jamais juste après un petit mot qui annonce la suite
      // (« les | enfants » casserait la liaison, « il | mange » sépare le sujet du verbe) ; on décale la coupure
      cuts = cuts.map(function (c, k) {
        var avant = k ? cuts[k - 1] : 0, apres = k + 1 < cuts.length ? cuts[k + 1] : w.length;
        var bon = function (x) { return x > avant && x < apres && !lie(w[x - 1]) && x - avant <= max + 1 && apres - x <= max + 1; };
        if (bon(c)) return c;
        for (var d = 1; d <= 2; d++) { if (bon(c - d)) return c - d; if (bon(c + d)) return c + d; }
        return c;
      });
      var deb = 0;
      cuts.concat([w.length]).forEach(function (c) { if (c > deb) out.push(w.slice(deb, c).join(' ')); deb = c; });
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
    /* La ponctuation est dite à part, après un petit silence (« … la mer | point ») : collée au mot (« la mer, point »),
       certaines voix allongent la fin du mot et prononcent le e muet (« conservatoi-reu »). Le | sépare les énoncés. */
    s = s.replace(/…/g, ' … ').replace(/([,.!?:;«»])/g, ' $1 ');
    var out = [], cur = [];
    s.split(/\s+/).filter(Boolean).forEach(function (w) {
      if (PONCT[w]) { if (cur.length) out.push(cur.join(' ')); cur = []; out.push(PONCT[w]); }
      else cur.push(w);
    });
    if (cur.length) out.push(cur.join(' '));
    return out.join(' | ');
  }

  /* Plan complet de lecture : écoute du texte entier, puis pour chaque phrase la phrase entière et ses groupes de souffle, puis relecture. */
  function plan(texte, opts) {
    opts = opts || {};
    var ps = phrases(texte), steps = [];
    ps.forEach(function (p, i) { steps.push({ type: 'ecoute', phrase: i, texte: p, dire: aDire(p, false) }); });
    ps.forEach(function (p, i) {
      var ms = morceaux(p, opts.max || 5);
      // comme en classe : la phrase entière d'abord, d'un seul souffle, puis groupe par groupe
      if (ms.length > 1) steps.push({ type: 'phrase', phrase: i, texte: p, dire: aDire(p, false) });
      ms.forEach(function (m, k) {
        steps.push({ type: 'morceau', phrase: i, morceau: k, nbMorceaux: ms.length, texte: m, mots: mots(m).length, dire: aDire(m, opts.ponct !== false) });
      });
    });
    ps.forEach(function (p, i) { steps.push({ type: 'relecture', phrase: i, texte: p, dire: aDire(p, false) }); });
    return { phrases: ps, steps: steps };
  }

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

  var api = { nettoyer: nettoyer, phrases: phrases, morceaux: morceaux, aDire: aDire, plan: plan, pourVoix: pourVoix };
  if (typeof module !== 'undefined') module.exports = api; else root.Lecteur = api;
})(this);

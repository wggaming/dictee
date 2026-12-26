// Génère les pages de référencement par classe (dictee-cp.html … dictee-cm2.html), le sitemap et llms.txt
// à partir de js/dictees.js. À relancer après avoir ajouté des dictées : node outils/pages-classes.mjs
import fs from 'fs'; import vm from 'vm'; import path from 'path';
const racine = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const ctx = {}; vm.runInNewContext(fs.readFileSync(path.join(racine, 'js/dictees.js'), 'utf8') + ';this.N=NIVEAUX;this.D=DICTEES;', ctx);
const SITE = 'https://dictee.wagramconseil.fr/';
const JOUR = new Date().toISOString().slice(0, 10);
const e = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const NOTIONS = {
  cp: ['les sons simples (ch, ou, on, an)', 'la majuscule et le point', 'les petits mots outils (le, la, un, il, est)'],
  ce1: ['le pluriel en -s', 'l\'accord du nom avec le déterminant', 'les sons difficiles (ill, ain, gn)'],
  ce2: ['le présent et l\'imparfait', 'les accords dans le groupe nominal', 'les mots invariables'],
  cm1: ['le passé composé et le passé simple', 'les homophones (a/à, et/est, son/sont)', 'l\'accord du participe passé avec être'],
  cm2: ['tous les temps de l\'indicatif', 'l\'accord du participe passé', 'les textes longs avec dialogues']
};
const pages = [];
for (const n of ctx.N) {
  const f = `dictee-${n.id}.html`; pages.push(f);
  const autres = ctx.N.filter(x => x.id !== n.id).map(x => `<a href="dictee-${x.id}.html">Dictée ${x.nom}</a>`).join(' · ');
  const liste = ctx.D[n.id].map(d => `<details class="card fiche"><summary><b>${e(d.t)}</b> <small>${d.x.split(/\s+/).length} mots</small></summary><p>${e(d.x)}</p></details>`).join('\n');
  const html = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Dictée ${n.nom} en ligne gratuite (${n.age}), lue à voix haute, corrigée</title>
<meta name="description" content="${ctx.D[n.id].length} dictées de ${n.nom} (${n.age}) lues à voix haute, avec pause, réécoute et correction affichée. Gratuit, sans inscription, sur téléphone ou tablette.">
<link rel="canonical" href="${SITE}${f}">
<meta property="og:title" content="Dictée ${n.nom} en ligne, lue à voix haute">
<meta property="og:description" content="${n.intro} Gratuit, l'enfant s'entraîne seul.">
<meta property="og:url" content="${SITE}${f}">
<meta property="og:type" content="article">
<meta name="theme-color" content="#3d6cff">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="site.css">
<script type="application/ld+json">
{"@context":"https://schema.org","@graph":[{"@type":"LearningResource","name":"Dictée ${n.nom} en ligne","description":"${ctx.D[n.id].length} dictées de ${n.nom} (${n.age}) lues à voix haute, avec pause, réécoute et correction affichée.","url":"https://dictee.wagramconseil.fr/${f}","learningResourceType":"Dictée","educationalLevel":"${n.nom}","inLanguage":"fr","isAccessibleForFree":true,"publisher":{"@type":"Organization","@id":"https://jeux.wagramconseil.fr/#wagram-jeux","name":"Wagram Jeux","url":"https://jeux.wagramconseil.fr/nos-jeux.html"}},{"@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Ma dictée","item":"${SITE}"},{"@type":"ListItem","position":2,"name":"Dictée ${n.nom}","item":"${SITE}${f}"}]}]}
</script>
</head>
<body>
<div class="wrap">
  <header class="top"><a class="brand" href="./">✏️ Ma <span>dictée</span></a></header>
  <h1>Dictée ${n.nom} <em>en ligne</em></h1>
  <p class="lead">Pour les enfants de ${n.nom} (${n.age}). Le site lit la dictée à voix haute, morceau par morceau, en disant la ponctuation : l'enfant écrit sur sa feuille, fait pause quand il veut, réécoute, puis se corrige avec le texte affiché à la fin.</p>
  <a class="gros principal" id="go" href="./?classe=${n.id}" style="text-decoration:none">▶ Commencer une dictée ${n.nom}</a>
  <section class="card">
    <h2>Ce que travaillent les dictées de ${n.nom}</h2>
    <ul>${NOTIONS[n.id].map(x => `<li>${e(x)}</li>`).join('')}</ul>
    <p class="muted">Lecture ${n.vitesse < 0.85 ? 'lente' : n.vitesse < 0.92 ? 'posée' : 'normale'}, morceaux d'environ ${n.mots} mots et ${String(n.secMot).replace('.', ',')} seconde${n.secMot >= 2 ? 's' : ''} d'écriture par mot : réglé pour l'âge, modifiable avant de commencer.</p>
  </section>
  <h2 style="margin-top:26px">Les ${ctx.D[n.id].length} dictées de ${n.nom}</h2>
  <p class="muted">Textes originaux. Parents : ouvrez une dictée pour la lire vous-même, ou laissez le site la dicter.</p>
${liste}
  <section class="card">
    <h2>Une dictée sur la leçon de la semaine</h2>
    <p>Prenez la leçon en photo : le site invente une nouvelle dictée avec ses règles et ses mots. Puis photographiez la copie : il repère les erreurs et propose une dictée sur ces erreurs. 3 dictées-leçon offertes, puis code à vie<span id="prix-code"></span> (paiement unique, sans abonnement).</p>
    <a class="gros secondaire" id="go-lecon" href="./?classe=${n.id}&amp;lecon=1" style="text-decoration:none">📷 Essayer avec ma leçon</a>
  </section>
  <footer class="pied">
    Autres classes : ${autres}
    <br>Pour le calcul : <a href="https://jeux.wagramconseil.fr/">Tables Express, les tables de multiplication en jeu</a>
    <br><a href="legal.html">Mentions légales et confidentialité</a> · Un site <a href="https://wagramconseil.fr">Wagram Conseil</a>
  </footer>
</div>
<script src="stats.js"></script>
<script src="reglages.js"></script>
<script>document.getElementById('go').addEventListener('click',function(){window.track&&window.track('page-${n.id}-go')});
document.getElementById('go-lecon').addEventListener('click',function(){window.track&&window.track('page-${n.id}-lecon')});
if(typeof PRICE_LABEL==='string')document.getElementById('prix-code').textContent=' à '+PRICE_LABEL;</script>
</body>
</html>
`;
  fs.writeFileSync(path.join(racine, f), html);
}
const urls = ['', ...pages, 'legal.html'];
fs.writeFileSync(path.join(racine, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${SITE}${u}</loc><lastmod>${JOUR}</lastmod></url>`).join('\n')}
</urlset>
`);
fs.writeFileSync(path.join(racine, 'llms.txt'), `# Ma dictée (dictées pour enfants lues à voix haute)

> Site français de dictées pour les enfants du CP au CM2. Le navigateur lit la dictée à voix haute (texte entier, puis morceau par morceau avec la ponctuation, puis relecture) : l'enfant s'entraîne seul sur téléphone, tablette ou ordinateur, avec un gros bouton pause, la réécoute du dernier morceau ou de la phrase, et le texte affiché à la fin pour se corriger. Dictées gratuites, sans inscription ni publicité. En option (6,99 € une seule fois, sans abonnement) : dictée inventée à partir d'une photo de la leçon, correction d'une copie photographiée et nouvelle dictée sur les erreurs. Site édité par WG Conseil (France).

## Dictées par classe
${ctx.N.map(n => `- [Dictée ${n.nom} (${n.age})](${SITE}dictee-${n.id}.html): ${n.intro}`).join('\n')}

## Autres pages
- [Accueil](${SITE}): choisir sa classe et commencer.
- [Mentions légales, CGV, confidentialité](${SITE}legal.html)
- [Tables Express et Calcul Express](https://jeux.wagramconseil.fr/): jeux chronométrés pour réviser les tables de multiplication, additions et soustractions (CP-CM2), du même éditeur.
- [Wagram Conseil](https://wagramconseil.fr/): éditeur du site.
`);
console.log('ok', pages.join(' '));

# Ma dictée (dictee.wagramconseil.fr)

**Site en ligne : [dictee.wagramconseil.fr](https://dictee.wagramconseil.fr/)** · tous les jeux et simulateurs : [jeux.wagramconseil.fr/nos-jeux.html](https://jeux.wagramconseil.fr/nos-jeux.html) · [vote.wagramconseil.fr](https://vote.wagramconseil.fr/) · [frais.wagramconseil.fr](https://frais.wagramconseil.fr/) · [freelance.wagramconseil.fr](https://freelance.wagramconseil.fr/)

Dictées pour enfants du CP au CM2, lues à voix haute par la voix de l'appareil : l'enfant s'entraîne seul sur téléphone ou tablette (gros bouton pause, réécouter le morceau, reprendre la phrase, texte affiché à la fin pour se corriger). Avec un code payant : dictée inventée à partir d'une photo de leçon, correction d'une copie photographiée, nouvelle dictée sur les erreurs. Site statique GitHub Pages, branche `main` = production.

## Où modifier quoi

| Je veux changer… | Fichier |
| --- | --- |
| Le prix affiché, l'achat en ligne (oui/non), l'adresse du service IA, le nombre de dictées-leçon offertes | `reglages.js` (et le prix dans `legal.html`, bloc « Identité du vendeur ») |
| Les dictées gratuites, les niveaux (vitesse de lecture, temps d'écriture par mot, longueur des morceaux) | `js/dictees.js` |
| Le découpage en phrases et morceaux, la ponctuation dite à voix haute | `js/lecteur.js` |
| Les écrans, la lecture, la correction, les fonctions photo | `js/app.js` |
| Les 3 vitesses de voix au choix de l'enfant (🐢 lente ×0,75, normale ×0,9, 🐇 rapide ×1,05 de la vitesse du niveau) | `js/app.js` (`VOIX_V`) |
| Les appels au service IA et les messages d'erreur | `js/ia.js` |
| Le service IA (Cloudflare Worker `dictee-ia`) : consignes données au modèle, limites par jour, vérification des codes | `worker/worker.js` (à recoller dans Cloudflare après modification) |
| Les couleurs | `site.css` |
| Mentions légales, CGV, confidentialité | `legal.html` |
| Les pages par classe (dictee-cp.html … dictee-cm2.html), le sitemap et llms.txt | générés depuis `js/dictees.js` : `node outils/pages-classes.mjs` après tout ajout de dictée |

## Service IA (gratuit)

Cloudflare Workers AI, plan gratuit (10 000 neurones par jour ; au-delà, les appels échouent, rien n'est facturé), modèle Mistral Small 3.1. Worker `dictee-ia` du compte Cloudflare de Wagram Conseil, avec le binding Workers AI `AI` et le secret `SEED` (graine des codes, jamais dans ce dépôt).
Achat : le Worker crée le paiement Mollie (6,99 €, secret `MOLLIE_KEY`) ; au retour sur le site (`?achat=1`), il vérifie le paiement et rend le code, affiché et enregistré sur l'appareil.
Jeux de geographie.wagramconseil.fr : le même Worker vend la carte de France complète (GE-, 4,99 €), la frise (FR-, 4,99 €) et le Pass famille (PA-, 19,99 €, accepté aussi ici pour les photos ; code Tables Express envoyé par mail) : actions `acheter_jeu`, `retour`, `verifier`.
Codes d'achat : `DI-XXXXX-XXXXX` = numéro (3 caractères) + signature HMAC-SHA256(SEED, 'DI:' + n°) (7 caractères), vérifiés par le Worker.

## Suivi (GoatCounter, sans cookie, chemins préfixés `/dictee`)

Événements (préfixés automatiquement par `dictee-` dans `stats.js`, ex. `dictee-pause`) : `niveau-<classe>`, `hasard`, `debut-<classe>`, `pause`, `re-morceau`, `re-phrase`, `passer-ecoute`, `fin-<classe>`, `fin-anticipee`, `refaire`, `lecon-ouvre`, `lecon-ok`, `copie-ouvre`, `copie-ok`, `adapter-ok`, `offre-vue-correction` / `offre-vue-lecon` (offre payante affichée), `clic-achat`, `achat-ok`, `code-ok`, `ia-erreur-<code>`, `page-<classe>-go` (bouton des pages par classe), `voix-lente` / `voix-normale` / `voix-rapide` (vitesse de la voix choisie par l'enfant), `fin-vers-francais` / `fin-vers-maths` (bloc « Pour continuer à t'entraîner en <classe> » sous la correction, vers francais-<classe>.html / maths-<classe>.html avec utm_source=dictee&utm_medium=fin ; bloc dans `index.html`, liens remplis par `majSuiteJeux` dans `js/app.js`).

## Tests

`node test/lecteur.test.js` (découpage de toutes les dictées), `node test/textes.test.js` (relecture : texte des dictées identique dans les données et les pages, nombre de mots, typographie, fautes déjà corrigées), `node test/worker.test.mjs` (comparaison mot à mot, codes), `node test/parcours.mjs` (parcours complet à 390 px avec voix et IA simulées, Playwright), `node test/page-classe.mjs` (pages de classe : prix, lien « Essayer avec ma leçon »), `node test/fin-jeux.mjs` (dictée CE1 lue jusqu'au bout à 390 et 768 px : bloc vers les jeux de français et de maths de la classe, UTM, événements), `node test/vitesse-voix.mjs` (vitesse de la voix lente / normale / rapide sur iPhone et Android émulés : appliquée, réglable pendant la dictée, mémorisée).

## Barre « Nos jeux » et prix discrets (02/12/2026)

- Une barre commune `<nav class="wg-jeux">` (Tables · Dictée · Géographie · Histoire) est collée en tête des pages des trois sites de jeux (jeux, dictee, geographie), avec son style juste après. Même code partout : si un jeu est ajouté, modifier la barre sur les trois dépôts.
- Consigne de Matthieu : pas de prix dans les accroches, titres ou boutons des pages ; le prix n'apparaît qu'à la fin des parties gratuites (écran d'offre), avec le lien vers le Pass famille (`https://geographie.wagramconseil.fr/france.html?offre=pass` ouvre directement l'offre Pass).

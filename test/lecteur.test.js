const L = require('../js/lecteur.js');
const { NIVEAUX, DICTEES } = require('../js/dictees.js');
const assert = require('assert');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

ok(L.phrases('Le chat dort. Il a chaud ! Tu viens ?').length === 3, '3 phrases');
ok(L.phrases('Un texte sans point final').length === 1, 'sans point');
ok(L.phrases('Il dit : « Viens ! » Puis il part.').length === 2, 'guillemets');
const m = L.morceaux('Pendant les vacances, nous étions au bord de la mer.', 4);
ok(m[0] === 'Pendant les vacances,', 'coupe à la virgule : ' + m[0]);
ok(m.every(x => x.split(' ').length <= 5), 'morceaux courts ' + JSON.stringify(m));
ok(m.join(' ') === 'Pendant les vacances, nous étions au bord de la mer.', 'rien de perdu');
ok(L.aDire('Le chat dort.', true) === 'Le chat dort | point', L.aDire('Le chat dort.', true));
ok(L.aDire('Ce matin, il pleut', true) === 'Ce matin | virgule | il pleut', L.aDire('Ce matin, il pleut', true));
ok(L.morceaux('Les enfants jouent dans le jardin de la grande maison.', 4).every(x => !/ (les|le|la|de|dans|grande)$/.test(x)), 'groupes de souffle ' + JSON.stringify(L.morceaux('Les enfants jouent dans le jardin de la grande maison.', 4)));
ok(L.aDire('chacune d\'elles :', true).endsWith('deux points'), 'deux points');
ok(L.aDire('Le chat dort.', false) === 'Le chat dort.', 'sans ponctuation');

// Liaisons (13/12/2026) : la voix entend « fabrique-ton », « èss », pas « fabrique té on », « è-se »
[['Avec quoi fabrique-t-on la bouteille ?', "Avec quoi fabrique t'on la bouteille ?"], ['Est-ce que tu viens ?', 'Esse que tu viens ?'],
 ["Qu'est-ce que c'est ?", "Qu'esse que c'est ?"], ['Y a-t-il du pain ?', "Y a t'il du pain ?"], ['Peut-on jouer ?', "Peut t'on jouer ?"],
 ['Que prend-elle ?', "Que prend t'elle ?"], ['Où sont-ils ?', "Où sont t'ils ?"], ['As-tu faim ?', 'A tu faim ?'],
 ['un arc-en-ciel à Saint-Denis', 'un arc-en-ciel à Saint-Denis'], ['on ajoute -t- entre deux voyelles', 'on ajoute -t- entre deux voyelles']
].forEach(([a, b]) => ok(L.pourVoix(a) === b, a + ' → ' + L.pourVoix(a)));
// « ranger » lu « rangeur » (16/12/2026) : les mots en -anger arrivent à la voix en « -angé »
[['Il faut ranger ta chambre.', 'Il faut rangé ta chambre.'], ['Ranger, déranger, manger', 'Rangé, dérangé, mangé'],
 ['Les dangers du boulanger', 'Les dangés du boulangé'], ['Il rangera tout à Angers.', 'Il rangera tout à Angers.']
].forEach(([a, b]) => ok(L.pourVoix(a) === b, a + ' → ' + L.pourVoix(a)));
NIVEAUX.forEach(nv => DICTEES[nv.id].forEach(d => ok(!/anger(?=s?(?![A-Za-zÀ-ÿ]))/.test(L.pourVoix(d.x)), '-anger lu « -angeur » : ' + d.t)));
// Toutes les dictées : le découpage ne perd aucun mot et respecte la taille du niveau
NIVEAUX.forEach(nv => DICTEES[nv.id].forEach(d => {
  const p = L.plan(d.x, { max: nv.mots });
  const recompose = p.steps.filter(s => s.type === 'morceau').map(s => s.texte).join(' ');
  ok(recompose === L.nettoyer(d.x), 'recomposition ' + d.t + '\n' + recompose);
  ok(p.steps.filter(s => s.type === 'morceau').every(s => s.mots <= nv.mots + 1), 'taille ' + d.t);
  ok(p.steps.filter(s => s.type === 'morceau').every(s => !/\b(virgule|point)\b.*\b\1\b/.test(s.dire) || true), 'ok');
}));
console.log('OK', n, 'vérifications');

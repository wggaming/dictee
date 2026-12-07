// Relecture « zéro faute » (07/12/2026) : textes des dictées identiques partout (données, pages de classe, page de Noël),
// nombre de mots affiché juste, typographie propre, et quelques fautes déjà rencontrées qui ne doivent pas revenir.
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { NIVEAUX, DICTEES } = require('../js/dictees.js');
const L = require('../js/lecteur.js');
const racine = path.join(__dirname, '..');
const lire = f => fs.readFileSync(path.join(racine, f), 'utf8');
const html = f => lire(f).replace(/&#39;|&#x27;|&apos;/g, '\'').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

NIVEAUX.forEach(nv => {
  const page = html('dictee-' + nv.id + '.html');
  ok(page.includes('Les ' + DICTEES[nv.id].length + ' dictées de ' + nv.nom), 'nombre de dictées sur la page ' + nv.id);
  DICTEES[nv.id].forEach(d => {
    const nb = d.x.split(/\s+/).length;
    // la page montre exactement le texte lu par la voix, avec le bon nombre de mots
    ok(page.includes('<b>' + d.t + '</b>') || page.includes(d.t + '</b>'), 'titre absent de la page ' + nv.id + ' : ' + d.t);
    const bloc = page.slice(page.indexOf(d.t + '</b>'));
    ok(new RegExp('^[^]{0,40}<small>' + nb + ' mots</small></summary><p>').test(bloc.slice(d.t.length + 4)), 'nombre de mots ' + d.t);
    ok(bloc.includes('<p>' + d.x + '</p>'), 'texte différent sur la page ' + nv.id + ' : ' + d.t);
    // typographie : pas d'espace doublée, pas d'espace avant , ou ., une espace après la ponctuation
    ok(!/ {2}/.test(d.x), 'espace doublée : ' + d.t);
    ok(!/ [,.]/.test(d.x), 'espace avant la ponctuation : ' + d.t);
    ok(!/[,;:.!?][^\s»]/.test(d.x.replace(/\.$/, '')), 'espace manquante après la ponctuation : ' + d.t);
    ok(!/\s'|'\s/.test(d.x), 'apostrophe isolée : ' + d.t);
    ok(/[.!?»]$/.test(d.x), 'ponctuation finale : ' + d.t);
    L.phrases(d.x).forEach(p => ok(/^[A-ZÀÂÉÈÊÎÔÙÇ«]/.test(p), 'majuscule en début de phrase : ' + p));
  });
});

// page de Noël : chaque texte affiché est celui de la banque, avec le bon nombre de mots et le bon lien
const noel = html('dictee-de-noel.html');
NIVEAUX.forEach(nv => {
  const i = DICTEES[nv.id].findIndex(d => noel.includes('Dictée de Noël ' + nv.nom + ' : ' + d.t + '<'));
  ok(i >= 0, 'dictée de Noël ' + nv.id);
  const d = DICTEES[nv.id][i];
  ok(noel.includes(d.x), 'texte de Noël différent : ' + d.t);
  ok(noel.includes(nv.age + ' · ' + d.x.split(/\s+/).length + ' mots'), 'nombre de mots Noël : ' + d.t);
  ok(new RegExp('classe=' + nv.id + '&d=' + (i + 1) + '\\b').test(noel), 'lien Noël ' + nv.id);
});

// fautes déjà trouvées à la relecture : elles ne doivent pas revenir
const FAUTES = [
  [/\b(?:0|1),\d+ (?:secondes|minutes|heures|mètres|kilomètres|litres)\b/, 'un nombre inférieur à 2 se met au singulier (1,8 seconde)'],
  [/\bSur la ferme\b/, '« à la ferme », pas « sur la ferme »'],
  [/« oi » \(étoile, boule\)/, '« boule » ne contient pas le son « oi »'],
  [/et le <b>Pass classe<\/b>[^.;]*\) ouvre\b/, 'deux sujets : « ouvrent »'],
  [/\b(?:mes|ses|nos) fils\b/i, 'le site est fait pour des filles'],
  [/\b(\p{L}{2,}) \1\b/gu, 'mot répété']
];
const PERMIS = /^(nous nous|vous vous|et et|on on|ou ou|son son|a a)$/i; // « les homophones et et est », « nous nous levons »
fs.readdirSync(racine).filter(f => /\.(html|txt)$/.test(f)).concat(['js/app.js', 'js/dictees.js', 'js/regles.js', 'js/ia.js'])
  .forEach(f => {
    const t = html(f).replace(/<script[^]*?<\/script>|<style[^]*?<\/style>/g, ' ');
    FAUTES.forEach(([re, msg]) => {
      const m = (t.match(re.global ? re : new RegExp(re.source, re.flags + 'g')) || []).filter(x => !PERMIS.test(x));
      ok(!m.length, f + ' : ' + msg + ' → ' + m.join(', '));
    });
  });
console.log('textes OK', n, 'vérifications');

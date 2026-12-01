/* Réglages du site de dictées : seul endroit où changer l'adresse du service IA, le prix et le lien de paiement. */
var IA_URL = 'https://dictee-ia.wagramconseil15.workers.dev';            // adresse du Worker Cloudflare (worker/worker.js), ex. 'https://dictee-ia.xxx.workers.dev'. Vide = fonctions photo masquées.
var ACHAT_EN_LIGNE = true;  // bouton d'achat du code (paiement Mollie créé par le service IA, code affiché au retour). false = « bientôt ».
var PACK_NOEL = false;   // pack de Noël Dictée + Tables Express (9,99 €, validé par Matthieu le 01/12/2026) : passer à true APRÈS avoir recollé worker/worker.js dans Cloudflare
var PACK_LABEL = '9,99 €';
var PRICE_LABEL = '6,99 €';   // prix affiché (validé par Matthieu le 30/11/2026)
var CONTACT_EMAIL = 'matthieu@wagramconseil.fr';
var LECONS_OFFERTES = 3;    // dictées « depuis ma leçon » offertes sans code, par appareil

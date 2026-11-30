/* Réglages du site de dictées : seul endroit où changer l'adresse du service IA, le prix et le lien de paiement. */
var IA_URL = '';            // adresse du Worker Cloudflare (worker/worker.js), ex. 'https://dictee-ia.xxx.workers.dev'. Vide = fonctions photo masquées.
var PAYMENT_URL = '';       // lien de paiement Mollie de l'offre « Correction » (vide = offre affichée « bientôt »)
var PRICE_LABEL = '6,99 €';   // prix affiché (validé par Matthieu le 30/11/2026)
var CONTACT_EMAIL = 'matthieu@wagramconseil.fr';
var LECONS_OFFERTES = 3;    // dictées « depuis ma leçon » offertes sans code, par appareil

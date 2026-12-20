// Hors-ligne : le service worker (sw.js) garde toute l'app en mémoire, et la page dit où il en est.

import { $ } from '../noyau/dom.js';
import { recharge } from '../noyau/recharge.js';

const ligne = $('hint');

function dit(texte, efface) {
  ligne.textContent = texte;
  ligne.style.transition = 'opacity .6s';
  ligne.style.opacity = '';
  if (efface) setTimeout(() => (ligne.style.opacity = '0'), 4000);
}

// à la première visite, l'installation est abandonnée s'il manque un fichier essentiel : on la relance
async function installe(essai = 1) {
  const { installing } = await navigator.serviceWorker.register('sw.js');
  installing?.addEventListener('statechange', () => {
    if (installing.state === 'redundant' && essai < 5) setTimeout(installe, 10000 * essai, essai + 1);
  });
}

// une app installée peut rester des jours en arrière-plan sans jamais se recharger : on cherche une mise à
// jour à son retour
function surveille() {
  let vu = Date.now();
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden || Date.now() - vu < 600000) return;
    vu = Date.now();
    const installation = await navigator.serviceWorker.getRegistration();
    (installation ? installation.update() : installe()).catch(() => {});
  });
  // une nouvelle version vient de s'installer : on recharge une fois pour l'afficher
  if (!navigator.serviceWorker.controller) return;
  navigator.serviceWorker.addEventListener('controllerchange', recharge, { once: true });
}

// les fichiers de la liste absents du cache
async function manquants(liste) {
  let moins = liste;
  for (const nom of await caches.keys()) {
    if (!nom.startsWith('cartes-')) continue;
    const cache = await caches.open(nom);
    const presents = new Set((await cache.keys()).map(r => new URL(r.url).pathname));
    const absents = liste.filter(f => !presents.has(new URL(f, location.href).pathname));
    if (absents.length < moins.length) moins = absents;
  }
  return moins;
}

let liste = null; // tous les fichiers de l'app
let essais = 0;
let avant = 0; // nombre de fichiers en cache au tour d'avant
let immobile = 0; // secondes sans nouveau fichier
let relances = 0;

async function suit() {
  try {
    const reponse = liste || (await fetch('sw-files.json', { cache: 'no-store' }).catch(() => null));
    if (reponse?.ok) liste = await reponse.json();
    const absents = liste ? await manquants(liste) : [];
    const n = liste ? liste.length - absents.length : 0;
    if (n && !absents.length) return dit('✓ Disponible hors-ligne', true);
    if (n && !navigator.onLine) {
      window.addEventListener('online', suit, { once: true });
      return dit('Hors-ligne', true);
    }
    dit(`Mise en cache… ${n} / ${liste?.length ?? '?'}`);
    immobile = n === avant ? immobile + 1 : 0;
    avant = n;
    // l'installation est finie, mais des images ont été ratées : les demander suffit, sw.js les range
    if (immobile > 8 && navigator.serviceWorker.controller) {
      if (++relances > 3) return dit("Hors-ligne incomplet : rouvre l'app avec du réseau");
      immobile = 0;
      for (const f of absents) await fetch(f).catch(() => {});
    }
  } catch (e) {
    dit('Hors-ligne : ' + (e?.message || e));
  }
  // sans réponse du serveur, on espace les essais au lieu d'insister chaque seconde
  if (++essais < 400) setTimeout(suit, liste ? 1000 : Math.min(1000 * essais, 30000));
}

if ('serviceWorker' in navigator && 'caches' in window) {
  installe().catch(e => dit('Hors-ligne : erreur ' + (e?.message || e)));
  surveille();
  suit();
} else {
  dit('Hors-ligne indisponible ici : ouvre la page dans Safari (pas en navigation privée)');
}

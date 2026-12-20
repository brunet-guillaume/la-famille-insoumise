// Mise en page de l'écran principal : la grande carte prend la place qui reste entre le titre et la main.
// Tout est mesuré à l'écran : un calcul basé sur 100vh et les zones de sécurité décalait la carte sur iPhone.

import { $, mainEl, scene } from './dom.js';
import { largeurJoue } from '../jeu/collection.js';
import { disposeMain, eventail } from '../jeu/eventail.js';
import { courante } from '../jeu/navigation.js';
import { afficheTitre } from '../jeu/titre.js';
import { redimensionneCanvas } from '../rendu/webgl.js';
import { oublieAngles } from '../gestes/capteur.js';

const RAPPORT = 1749 / 1241; // hauteur d'une carte pour une largeur de 1
const fleches = [$('prevBtn'), $('nextBtn')];
const barreInstallation = $('install');

// place la grande carte entre le bloc du haut (ou la barre d'installation) et le bouton « carte jouée »
function disposeCarte() {
  const info = document.querySelector('.info').getBoundingClientRect();
  const roue = $('reglBtn').getBoundingClientRect();
  const sousLaRoue = (y, gauche) => (gauche < roue.right + 6 ? Math.max(y, roue.bottom + 8) : y);

  let haut = info.bottom + 18;
  if (!barreInstallation.hidden && !barreInstallation.classList.contains('off')) {
    const y = sousLaRoue(info.bottom + 10, (innerWidth - barreInstallation.offsetWidth) / 2);
    barreInstallation.style.top = y + 'px';
    haut = y + barreInstallation.offsetHeight + 14;
  }
  const hautMain = mainEl.getBoundingClientRect().top + 70 - eventail.hauteur * 0.3;
  // place du bouton, avec une marge au-dessus et en dessous
  const bas = hautMain - 36 * eventail.echelle - 2 * 16;

  const largeurPossible = () =>
    Math.min(innerWidth * 0.82, 380 * eventail.echelle, Math.max(160, bas - haut) / RAPPORT);
  haut = sousLaRoue(haut, (innerWidth - largeurPossible()) / 2);
  const largeur = largeurPossible();
  const hautCarte = haut + (Math.max(160, bas - haut) - largeur * RAPPORT) / 2;
  scene.style.setProperty('--w', largeur + 'px');
  scene.style.top = hautCarte + 'px';
  // calculé et non mesuré : la carte est peut-être en train de glisser
  return { hautCarte, basCarte: hautCarte + largeur * RAPPORT, hautMain };
}

// place la carte et tout ce qui l'entoure : flèches, bouton « carte jouée », recherche et création
export function disposeTout() {
  const { hautCarte, basCarte, hautMain } = disposeCarte();
  fleches.forEach(b => {
    b.style.top = (hautCarte + basCarte) / 2 + 'px';
  });
  largeurJoue(); // la taille du texte dépend de l'écran
  // centré entre le bas de la carte et le haut de la main (la carte affichée, qui dépasse, comprise), jamais collé à la carte
  const bouton = $('playQuick');
  const hauteur = bouton.offsetHeight || 36;
  const y = Math.max(basCarte + 16, (basCarte + hautMain) / 2 - hauteur / 2);
  bouton.style.top = y + 'px';
  for (const id of ['rechBtn', 'plusBtn']) $(id).style.top = y + (hauteur - $(id).offsetHeight) / 2 + 'px';
  $('partDit').style.top = $('partBtn').getBoundingClientRect().bottom + 10 + 'px';
}

export function redispose() {
  scrollTo(0, 0);
  disposeMain();
  disposeTout();
}

window.addEventListener('resize', () => {
  redimensionneCanvas();
  disposeMain();
  afficheTitre(courante);
  disposeTout();
});

// au retour en portrait, iOS ne donne les bonnes dimensions qu'après son animation : on replace tout
// plusieurs fois
matchMedia('(orientation: portrait)').addEventListener('change', () => {
  oublieAngles();
  [0, 150, 450, 900].forEach(ms => setTimeout(redispose, ms));
});

// iOS se recale parfois sans prévenir la fenêtre ; pas pendant la frappe, sinon le champ repart sous le clavier
window.visualViewport?.addEventListener('resize', () => {
  if (!document.activeElement?.matches('input, textarea')) redispose();
});

// à l'ouverture, la mise en page bouge encore un peu : polices, barre du navigateur
export function premiereDisposition() {
  disposeTout();
  requestAnimationFrame(disposeTout);
  document.fonts?.ready.then(disposeTout);
  [200, 600, 1500].forEach(ms => setTimeout(disposeTout, ms));
}

// Pencher la carte au doigt ou à la souris, et la retourner d'un toucher.

import { carteEl, coucheCarte, plateau } from '../noyau/dom.js';
import { borne } from '../noyau/outils.js';
import { enMouvement } from '../jeu/navigation.js';
import { zoom } from './zoom.js';

export const visee = { x: 0, y: 0 }; // inclinaison voulue, de -1 à 1
// inclinaison de la carte, qui la rejoint comme un ressort (rendu/boucle.js)
export const position = { x: 0, y: 0 };
export const vitesse = { x: 0, y: 0 };

export const geste = {
  enCours: false, // un doigt est posé
  prise: null, // où il s'est posé, et l'inclinaison à ce moment-là
  appui: null, // toucher qui retournera la carte, s'il reste court et immobile
  dernier: -1e9, // moment du dernier geste : la carte se balance toute seule un peu après
  capteur: false, // la carte suit l'inclinaison du téléphone (capteur.js)
};

export const face = { angle: 0, vitesse: 0, visee: 0 }; // 0 : face, 180 : dos

export function retourne() {
  if (!enMouvement()) face.visee = face.visee ? 0 : 180;
}

// une nouvelle carte arrive toujours de face
export function remetDroite() {
  Object.assign(visee, { x: 0, y: 0 });
  Object.assign(position, { x: 0, y: 0 });
  Object.assign(vitesse, { x: 0, y: 0 });
  face.angle = face.vitesse = face.visee = 0;
}

// Au doigt, la carte suit le déplacement depuis le point de contact : un tiers de sa largeur suffit pour
// l'incliner à fond.
// La souris, elle, donne une position absolue.
function suis(e) {
  if (zoom.versZ > 1.02) return; // zoomée, la carte se déplace au lieu de pencher
  const r = carteEl.getBoundingClientRect();
  const { prise } = geste;
  if (prise) {
    visee.x = borne(prise.penche.x + (e.clientX - prise.x) / (r.width * 0.33));
    visee.y = borne(prise.penche.y + (e.clientY - prise.y) / (r.height * 0.33));
  } else {
    visee.x = borne(((e.clientX - r.left) / r.width - 0.5) * 2);
    visee.y = borne(((e.clientY - r.top) / r.height - 0.5) * 2);
  }
  geste.dernier = performance.now();
}

plateau.addEventListener('pointerdown', e => {
  geste.enCours = true;
  geste.prise = { x: e.clientX, y: e.clientY, penche: { ...position } };
  geste.dernier = performance.now();
  Object.assign(visee, position);
});

plateau.addEventListener('pointermove', e => {
  if (geste.enCours || e.pointerType === 'mouse') suis(e);
});

for (const nom of ['pointerup', 'pointercancel', 'pointerleave']) {
  plateau.addEventListener(nom, () => {
    geste.enCours = false;
    if (!geste.capteur) Object.assign(visee, { x: 0, y: 0 });
  });
}

for (const nom of ['pointerup', 'pointercancel']) {
  window.addEventListener(nom, () => {
    geste.prise = null;
  });
}

// les clics arrivent sur la couche 3D, pas sur la carte elle-même
coucheCarte.addEventListener('pointerdown', e => {
  if (!enMouvement()) geste.appui = { x: e.clientX, y: e.clientY, t: performance.now() };
});

window.addEventListener('pointerup', e => {
  const { appui } = geste;
  if (!appui) return;
  const chemin = Math.hypot(e.clientX - appui.x, e.clientY - appui.y);
  if (chemin < 10 && performance.now() - appui.t < 350) retourne();
  geste.appui = null;
});

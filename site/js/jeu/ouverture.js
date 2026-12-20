// Sur quelle carte l'app s'ouvre : celle d'un lien reçu, sinon la carte du jour.

import { CARTES } from '../donnees/cartes.js';
import { demasque } from '../noyau/reglages.js';
import { groupe, NB_JEU } from './familles.js';
import { MAIN, ordonne, RANG } from './ordre.js';

// Carte du jour : la même pour tout le monde, sans serveur. Un pas de 11 dans les 42 cartes passe par chacune
// avant de recommencer, en changeant de famille. Les 24 et 25 décembre, c'est la carte qui parle de Noël.
function carteDuJour() {
  const d = new Date();
  const jour = Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  const noel = CARTES.slice(0, NB_JEU).findIndex(c => /Noël/.test(c.idee));
  const cestNoel = d.getMonth() === 11 && (d.getDate() === 24 || d.getDate() === 25);
  let i = cestNoel && noel >= 0 ? noel : (jour * 11) % NB_JEU;
  // sa famille est masquée : la suivante
  for (let k = 0; k < NB_JEU && RANG[i] == null; k++) i = (i + 1) % NB_JEU;
  return { jour, i: RANG[i] == null ? -1 : i };
}

export let duJour = carteDuJour(); // { jour, i }, avec i = -1 si toutes les familles du jeu sont masquées

// l'app installée peut rester ouverte des jours. Renvoie vrai si la carte du jour a changé
export function changeDeJour() {
  const nouvelle = carteDuJour();
  if (nouvelle.jour === duJour.jour) return false;
  duJour = nouvelle;
  return true;
}

// lien vers une carte du jeu : « …/#20 », sa place dans les 42. Renvoie son index, ou -1
export function carteDuLien(texte) {
  const trouve = /(?:^|\/)#(\d{1,2})(?![\w-])/.exec((texte || '').trim());
  const n = trouve ? +trouve[1] : 0;
  return n && n <= NB_JEU ? n - 1 : -1;
}

export const parLien = carteDuLien(location.hash);

if (parLien >= 0 && RANG[parLien] == null) {
  demasque(groupe(parLien));
  ordonne();
}

export function premiereCarte() {
  if (parLien >= 0) return parLien;
  return duJour.i < 0 ? MAIN[0] : duJour.i;
}

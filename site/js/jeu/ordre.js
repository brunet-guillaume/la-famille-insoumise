// Ordre de la main. CARTES ne change jamais d'ordre : tout ce qui touche à la main passe par ces trois listes.

import { CARTES } from '../donnees/cartes.js';
import { reglages } from '../noyau/reglages.js';
import { groupe, NB_JEU } from './familles.js';

export let TRI = []; // toutes les cartes, triées
export let MAIN = []; // les cartes affichées, de gauche à droite
export let RANG = []; // place de chacune dans la main ; rien si sa famille est masquée

export function ordonne() {
  // familles inventées : après les 7, dans l'ordre de leur création
  const inventees = [
    ...new Set(
      CARTES.slice(NB_JEU)
        .map(c => c.groupe)
        .filter(g => typeof g === 'string'),
    ),
  ];
  const famille = i => (typeof groupe(i) === 'string' ? 7 + inventees.indexOf(groupe(i)) : groupe(i));
  const aLaFin = i => (i >= NB_JEU && reglages.perso === 'fin' ? 1 : 0);
  // dans une famille : par numéro, puis par idée si deux cartes ont le même
  const compareIdees = (a, b) => CARTES[a].idee.localeCompare(CARTES[b].idee, 'fr', { sensitivity: 'base' });
  TRI = CARTES.map((_, i) => i).sort(
    (a, b) =>
      aLaFin(a) - aLaFin(b) ||
      famille(a) - famille(b) ||
      CARTES[a].num - CARTES[b].num ||
      compareIdees(a, b) ||
      a - b,
  );
  MAIN = TRI.filter(i => !reglages.masquees.includes(groupe(i)));
  if (!MAIN.length) MAIN = TRI; // jamais une main vide
  RANG = [];
  MAIN.forEach((i, rang) => {
    RANG[i] = rang;
  });
}

ordonne();

// la carte d'à côté ; après la dernière, on revient à la première
export const voisine = (i, sens) => MAIN[(RANG[i] + sens + MAIN.length) % MAIN.length];

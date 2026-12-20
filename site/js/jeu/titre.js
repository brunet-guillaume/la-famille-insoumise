// Le titre en haut de l'écran : nom de la carte, famille, badge « Carte du jour ».

import { CARTES } from '../donnees/cartes.js';
import { $ } from '../noyau/dom.js';
import { NB_JEU } from './familles.js';
import { carteDuLien, duJour } from './ouverture.js';

export const sousTitre = i =>
  i < NB_JEU
    ? `${CARTES[i].famille} · ${i + 1}\u00a0/\u00a0${NB_JEU}`
    : `${CARTES[i].famille} · carte\u00a0perso`;

// toujours sur une ligne, sinon la grande carte perd de la place :
// un nom long est écrit un peu plus petit, puis sans le « 20 / 42 »
function ajusteFamille(el, i) {
  const deborde = () => el.scrollWidth > el.clientWidth;
  const plein = parseFloat(getComputedStyle(el).fontSize);
  const serre = () => {
    // par pas : la police du système s'élargit en rapetissant
    for (let taille = plein; deborde() && taille > plein - 2.5;) {
      taille -= 0.25;
      el.style.fontSize = taille + 'px';
    }
  };
  serre();
  if (deborde() && i < NB_JEU) {
    el.textContent = CARTES[i].famille;
    el.style.fontSize = '';
    serre();
  }
}

export function afficheTitre(i) {
  $('cName').textContent = CARTES[i].nom;
  const famille = $('cFam');
  famille.textContent = sousTitre(i);
  famille.style.fontSize = '';
  if (famille.textContent.length > 32) ajusteFamille(famille, i);
  $('jourTag').classList.toggle('on', i === duJour.i);
  // on est passé à une autre carte que celle du lien
  const duLien = carteDuLien(location.hash);
  if (duLien >= 0 && duLien !== i) history.replaceState(null, '', location.pathname + location.search);
}

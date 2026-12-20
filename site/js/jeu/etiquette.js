// L'étiquette au-dessus de la carte survolée dans la main : son nom et sa famille.

import { CARTES } from '../donnees/cartes.js';
import { $, mainEl } from '../noyau/dom.js';
import { decaleAuBord, eventail, plusProche } from './eventail.js';
import { sousTitre } from './titre.js';

const etiquette = $('tip');
let carte = -1; // celle dont elle donne le nom
let x = null;
let y = 0;
let largeur = 0;
let cacheeA = 0; // moment où elle a disparu

export function montreEtiquette() {
  const visible = etiquette.classList.contains('on');
  if (eventail.doigt == null) {
    if (visible) cacheeA = performance.now();
    etiquette.classList.remove('on');
    return;
  }
  const i = plusProche();
  if (i !== carte) {
    carte = i;
    etiquette.querySelector('b').textContent = CARTES[i].nom;
    etiquette.querySelector('span').textContent = sousTitre(i);
    // la largeur glisse vers celle du nouveau texte
    const avant = etiquette.offsetWidth;
    etiquette.style.width = '';
    largeur = etiquette.offsetWidth + 1;
    if (visible) {
      etiquette.style.width = avant + 'px';
      etiquette.offsetWidth; // force le point de départ de l'animation
    }
    etiquette.style.width = largeur + 'px';
  }
  // elle apparaît directement au-dessus de sa carte, sauf si elle était encore visible
  if (!visible && performance.now() - cacheeA > 200) x = null;
  etiquette.classList.add('on');
}

// glisse jusqu'au-dessus de la carte levée (à une hauteur moyenne, pour ne pas monter et descendre à chaque
// carte)
export function placeEtiquette(dt) {
  if (!etiquette.classList.contains('on') || carte < 0) return;
  const place = eventail.places[carte];
  if (!place) return; // carte supprimée entre-temps
  const marge = largeur / 2 + 8;
  const centre = place.x + decaleAuBord(place.x) + eventail.largeur / 2;
  const versX = Math.max(marge, Math.min(innerWidth - marge, centre));
  const haut = mainEl.getBoundingClientRect().top + 70 + place.y;
  const versY = haut - eventail.hauteur * (0.54 + 0.3 * eventail.sorties[carte]) - 8;
  if (x == null) {
    x = versX;
    y = versY;
  } else {
    const k = Math.min(1, dt * 18);
    x += (versX - x) * k;
    y += (versY - y) * k;
  }
  etiquette.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
}

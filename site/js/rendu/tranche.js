// Tranche de la carte : des couches de carton crème empilées en profondeur, visibles quand la carte penche.

import { $ } from '../noyau/dom.js';
import { EFFETS } from './effets.js';

export function dessineTranche() {
  const nb = Math.min(24, Math.round(EFFETS.epaisseur * 2.5));
  $('edge').innerHTML = Array.from({ length: nb }, (_, k) => {
    const p = (k + 1) / nb;
    // un peu plus clair sur les faces, légèrement plus soutenu au cœur
    const clarte = Math.round(76 - 10 * (1 - Math.abs(p - 0.5) * 2));
    const z = (-p * EFFETS.epaisseur).toFixed(2);
    return `<i style="transform:translateZ(${z}px);background:hsl(38 26% ${clarte}%)"></i>`;
  }).join('');
}

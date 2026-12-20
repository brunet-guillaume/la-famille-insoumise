// La bulle et le doigt animé, partagés par les premiers gestes (guide.js) et les astuces (astuces.js).

import { $ } from '../noyau/dom.js';

export const bulle = $('guide');
export const doigt = $('doigt');

// entoure un bouton avec l'anneau, et rapproche la bulle sans la faire sortir de l'écran
export function entoure(b) {
  const r = b.getBoundingClientRect();
  const m = 5;
  const demi = bulle.offsetWidth / 2 + 16;
  bulle.style.left = Math.min(Math.max(r.left + r.width / 2, demi), innerWidth - demi) + 'px';
  Object.assign(doigt.style, {
    left: r.left - m + 'px',
    top: r.top - m + 'px',
    width: r.width + 2 * m + 'px',
    height: r.height + 2 * m + 'px',
  });
}

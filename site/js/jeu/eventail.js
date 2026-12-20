// La main : des miniatures en éventail, en bas de l'écran. Celle sous le doigt se lève, ses voisines s'écartent.

import { CARTES } from '../donnees/cartes.js';
import { mainEl } from '../noyau/dom.js';
import { borne, deuxChiffres } from '../noyau/outils.js';
import { montreEtiquette } from './etiquette.js';
import { choisie, choisis } from './navigation.js';
import { MAIN, RANG } from './ordre.js';

mainEl.innerHTML = CARTES.map(
  c => `<i style="background-image:url(thumbs/${deuxChiffres(c.page)}.jpg)"></i>`,
).join('');

export const miniatures = [...mainEl.children];

// l'éventail au repos : le survol continue entre deux cartes écartées
const zone = document.createElement('b');
zone.className = 'zone';
mainEl.append(zone);

const MARGE = 10; // entre la main et les bords de l'écran
const GROSSIT = 0.5; // la carte sous le doigt est agrandie de moitié

const zeros = () => CARTES.map(() => 0);

export const eventail = {
  // taille des miniatures et place de chacune au repos : { x, y, a }, a en degrés
  largeur: 60,
  hauteur: 85,
  echelle: 1, // agrandissement des grands écrans
  pas: 1, // écart entre deux cartes, en pixels
  places: [],
  // mouvement de chaque carte
  levees: zeros(), // 0 à 1 : sous le doigt
  ecarts: zeros(), // de combien elle laisse la place, en pixels
  sorties: zeros(), // 0 à 1 : affichée en grand, elle dépasse de la main
  // doigt ou souris
  doigt: null, // sa position horizontale
  appuye: false,
  pause: null, // où on vient de cliquer
};

// place les miniatures dans l'ordre de la main ; --d décale la bordure qui tourne d'une carte à l'autre
export function rangeMain() {
  for (const q of ['levees', 'ecarts', 'sorties']) eventail[q] = CARTES.map((_, i) => eventail[q][i] ?? 0);
  miniatures.forEach((el, i) => {
    const rang = RANG[i];
    el.hidden = rang == null;
    if (rang == null) return;
    el.style.zIndex = String(rang);
    el.style.setProperty('--d', `${-(rang % 6) * 0.15}s`);
  });
  document.body.classList.toggle('seule', MAIN.length < 2);
  disposeMain();
  dessineMain(0);
}

export function disposeMain() {
  const e = eventail;
  const racine = document.documentElement.style;
  // même seuil que dans le CSS
  const grandEcran = innerWidth >= 900 && innerHeight >= 640;
  e.echelle = grandEcran ? borne(innerHeight / 740, 1.15, 1.8) : 1;
  e.largeur = Math.round(borne(innerWidth * 0.15, 52, 86 * e.echelle));
  e.hauteur = Math.round((e.largeur * 1749) / 1241);
  racine.setProperty('--k', e.echelle);
  racine.setProperty('--tw', e.largeur + 'px');
  racine.setProperty('--th', e.hauteur + 'px');

  // toute la largeur quand la main est pleine ; avec peu de cartes, un éventail plus petit, au centre, où
  // elles se chevauchent encore
  const course = innerWidth - e.largeur - MARGE * 2;
  const nb = MAIN.length;
  e.pas = nb > 1 ? Math.min(course / (nb - 1), e.largeur * 0.62) : 1;
  const debut = (innerWidth - e.largeur - e.pas * (nb - 1)) / 2;
  e.places = [];
  MAIN.forEach((i, rang) => {
    const x = debut + rang * e.pas;
    const t = (x - MARGE) / course - 0.5;
    e.places[i] = { x, y: t * t * 4 * 22, a: t * 26 }; // arc et rotation de l'éventail
  });
  // un peu plus large que la main : au bout, la carte levée n'est plus tout à fait sous la souris
  zone.style.left = debut - MARGE + 'px';
  zone.style.width = e.pas * (nb - 1) + e.largeur + MARGE * 2 + 'px';
  // plus les cartes sont espacées, moins les voisines s'écartent : elles touchent toujours la carte levée
  e.ecartMax = e.largeur * Math.min(0.9, (1.08 - e.pas / e.largeur) / 0.865);
}

// aux deux bouts de la main, une carte agrandie sortirait de l'écran : de combien la ramener vers l'intérieur
export function decaleAuBord(x) {
  const deborde = (eventail.largeur * GROSSIT) / 2;
  const gauche = x - deborde;
  const droite = x + eventail.largeur + deborde;
  return Math.max(0, MARGE - gauche) - Math.max(0, droite - (innerWidth - MARGE));
}

export function dessineMain(dt) {
  const e = eventail;
  // position du doigt en « rang de carte » ; au bord, la carte du bout se lève au lieu de s'écarter
  const doigt =
    e.doigt == null
      ? null
      : borne((e.doigt - e.places[MAIN[0]].x - e.largeur / 2) / e.pas, 0, MAIN.length - 1);
  const bord = doigt == null ? 0 : decaleAuBord(e.places[MAIN[0]].x + doigt * e.pas);
  const vite = Math.min(1, dt * 14);
  MAIN.forEach((i, rang) => {
    let levee = 0;
    let ecart = 0;
    if (doigt != null) {
      const d = rang - doigt;
      levee = Math.exp(-(d * d) / 0.22); // seule la carte sous le doigt se lève, les voisines à peine
      // les voisines s'écartent pour lui laisser la place, de moins en moins loin
      ecart =
        (bord + Math.sign(d) * e.ecartMax * (1 - Math.exp(-(d * d) / 0.5))) * Math.exp(-Math.abs(d) / 14);
    }
    e.levees[i] += (levee - e.levees[i]) * vite;
    e.ecarts[i] += (ecart - e.ecarts[i]) * vite;
    // la carte affichée reste sortie de la main : on voit son nom, son numéro et sa famille
    e.sorties[i] += ((i === choisie ? 1 : 0) - e.sorties[i]) * Math.min(1, dt * 12);

    const { x, y, a } = e.places[i];
    const m = e.levees[i];
    const haut = y - m * e.hauteur * 0.12 - e.sorties[i] * e.hauteur * 0.3;
    const transform =
      `translate(${(x + e.ecarts[i]).toFixed(1)}px, ${haut.toFixed(1)}px) ` +
      `rotate(${(a * (1 - m)).toFixed(2)}deg) scale(${(1 + m * GROSSIT).toFixed(3)})`;
    // on ne touche au style que si la position a vraiment changé
    const el = miniatures[i];
    if (el.transformEcrit === transform) return;
    el.transformEcrit = transform;
    el.style.transform = transform;
  });
}

// la carte la plus proche du doigt
export function plusProche() {
  let proche = MAIN[0];
  let mini = Infinity;
  eventail.places.forEach(({ x }, i) => {
    const d = Math.abs(x + eventail.largeur / 2 - eventail.doigt);
    if (d < mini) {
      mini = d;
      proche = i;
    }
  });
  return proche;
}

function suisDoigt(x) {
  eventail.doigt = x;
  montreEtiquette();
}

mainEl.addEventListener('pointerdown', e => {
  eventail.appuye = true;
  suisDoigt(e.clientX);
  mainEl.setPointerCapture(e.pointerId);
});

mainEl.addEventListener('pointermove', e => {
  // après un clic, le survol reste coupé tant que la souris n'a pas vraiment bougé
  const { pause } = eventail;
  if (pause && Math.hypot(e.clientX - pause.x, e.clientY - pause.y) < 24) return;
  eventail.pause = null;
  if (eventail.appuye || e.pointerType === 'mouse') suisDoigt(e.clientX);
});

mainEl.addEventListener('pointerup', e => {
  if (!eventail.appuye) return;
  eventail.appuye = false;
  eventail.doigt = e.clientX;
  choisis(plusProche());
  eventail.pause = { x: e.clientX, y: e.clientY };
  suisDoigt(null); // la carte choisie n'est plus agrandie, elle redescend dans la main
});

mainEl.addEventListener('pointerleave', () => {
  if (eventail.appuye) return;
  eventail.pause = null;
  suisDoigt(null);
});

mainEl.addEventListener('pointercancel', () => {
  eventail.appuye = false;
  suisDoigt(null);
});

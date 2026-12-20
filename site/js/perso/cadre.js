// Le cadre de l'illustration : une photo ou un aplat, et le dessin fait au doigt par-dessus.

import { $ } from '../noyau/dom.js';
import { aChange } from './apercu.js';
import { atelier, illustrationCarte, LARGEUR_CADRE, pinceau, teintes } from './atelier.js';
import * as CartePerso from './modele.js';
import { doigts, finCadrage, glissePhoto, saisitPhoto } from './photo.js';

// cadrage d'une photo : le plus fin possible tant que le style se calcule vite sur cet appareil (cout :
// millisecondes par pixel, pour chaque style)
const FINESSES = [LARGEUR_CADRE, 760, 506];
const cout = {};
export let largeurCalcul = 760;
export let echelleCalcul = largeurCalcul / LARGEUR_CADRE;

function finesse(style) {
  largeurCalcul = cout[style] ? FINESSES.find(l => cout[style] * l * l < 400) || 506 : 760;
  echelleCalcul = largeurCalcul / LARGEUR_CADRE;
  return largeurCalcul;
}

// ----- le cadre : photo ou aplat, puis le dessin -----
export const planche = $('cPlanche');
let trace = null;
let dessinDemande = 0;
let fondUni = null;
let fondRapide = null;

export const redessinePlanche = () => {
  dessinDemande ||= requestAnimationFrame(() => {
    dessinDemande = 0;
    if (atelier.carte) compose();
  });
};

export function compose() {
  const i = illustrationCarte();
  const C = teintes();
  const f = dessineFondCadre(C);
  if (planche.height !== atelier.hauteur) planche.height = atelier.hauteur;
  const x = planche.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(f, 0, 0, LARGEUR_CADRE, atelier.hauteur);
  CartePerso.dessin(x, i, C, atelier.hauteur);
  $('cAnnule').disabled = !atelier.carte.illus.traits.length && !atelier.effaces;
  $('cEfface').disabled = !atelier.carte.illus.traits.length;
  $('cTabDessin').classList.toggle('plein', !!atelier.carte.illus.traits.length);
  $('cTabPhoto').classList.toggle('plein', !!atelier.photo);
}

function dessineFondCadre(C) {
  if (!atelier.photo) {
    const cle = C.moyen + atelier.hauteur;
    if (!fondUni || fondUni.cle !== cle) {
      fondUni = {
        cle,
        c: CartePerso.peinture(null, C, LARGEUR_CADRE, atelier.hauteur, fondUni ? fondUni.c : undefined),
      };
    }
    return fondUni.c;
  }
  // pendant le geste : couleurs seules, c'est instantané ; le style revient quand on lâche
  if (atelier.enGeste) {
    return (fondRapide = CartePerso.peinture(
      { ...atelier.photo, style: '', vite: true },
      C,
      506,
      Math.round((atelier.hauteur * 506) / LARGEUR_CADRE),
      fondRapide || undefined,
    ));
  }
  let im; // calculé une fois, l'aperçu de la carte reprend la même image
  const nouveau = !cout[atelier.photo.style];
  while (!im || (nouveau && finesse(atelier.photo.style) > im.width)) {
    // premier essai plus rapide que prévu : on affine tout de suite
    finesse(atelier.photo.style);
    const avant = atelier.photo.prete && atelier.photo.prete.c;
    const t = performance.now();
    im = CartePerso.illustration(atelier.photo, C, LARGEUR_CADRE, atelier.hauteur, false, echelleCalcul);
    if (im !== avant) cout[atelier.photo.style] = (performance.now() - t) / largeurCalcul / largeurCalcul;
  }
  largeurCalcul = im.width;
  echelleCalcul = largeurCalcul / LARGEUR_CADRE;
  return im;
}

// renote le dessin aux cotes du cadre actuel : à faire avant de toucher à la photo, qu'il ne doit pas suivre
// à ce moment-là
export function caleDessin() {
  const i = atelier.carte.illus;
  if (i.h0 === atelier.hauteur) return;
  const o = CartePerso.pose(illustrationCarte(), atelier.hauteur);
  const r = v => Math.round(v * 10) / 10;
  for (const t of [...i.traits, ...(atelier.effaces || [])]) {
    t.e = r(t.e * o.k);
    t.p = t.p.map(([x, y]) => [r(x * o.k + o.x), r(y * o.k + o.y)]);
  }
  i.h0 = atelier.hauteur;
}

// ----- dessin -----
const pointDessin = e => {
  const r = planche.getBoundingClientRect();
  const o = trace.pose;
  return [
    Math.round((((e.clientX - r.left) / r.width) * LARGEUR_CADRE - o.x) / o.k),
    Math.round((((e.clientY - r.top) / r.height) * atelier.hauteur - o.y) / o.k),
  ];
};

function commenceTrait(e) {
  if (trace) return;
  atelier.effaces = null;
  const i = atelier.carte.illus;
  if (!i.traits.length || (!atelier.photo && atelier.hauteur > i.h0)) caleDessin();
  trace = { doigt: e.pointerId, pose: CartePerso.pose(illustrationCarte(), atelier.hauteur) };
  trace.t = {
    c: pinceau.encre,
    e: Math.round((pinceau.taille / trace.pose.k) * 10) / 10,
    p: [pointDessin(e)],
  };
  if (pinceau.aplat) trace.t.plein = 1;
  i.traits.push(trace.t);
  redessinePlanche();
}

planche.addEventListener('pointerdown', e => {
  if (e.button || !atelier.carte) return;
  e.preventDefault();
  planche.setPointerCapture(e.pointerId);
  if (atelier.carte.illus.mode === 'dessin') commenceTrait(e);
  else if (atelier.photo) saisitPhoto(e);
});

planche.addEventListener('pointermove', e => {
  if (doigts.has(e.pointerId)) return glissePhoto(e);
  if (!trace || e.pointerId !== trace.doigt) return;
  const t = trace.t;
  for (const q of e.getCoalescedEvents?.() || [e]) {
    const p = pointDessin(q);
    const d = t.p[t.p.length - 1];
    if (Math.hypot(p[0] - d[0], p[1] - d[1]) > 4) t.p.push(p);
  }
  redessinePlanche();
});

const doigtLeve = e => {
  if (doigts.delete(e.pointerId)) {
    if (!doigts.size) finCadrage();
    return;
  }
  if (trace && e.pointerId === trace.doigt) {
    trace = null;
    redessinePlanche();
    aChange();
  }
};

planche.addEventListener('pointerup', doigtLeve);
planche.addEventListener('pointercancel', doigtLeve);

$('cAplat').addEventListener('click', () => {
  pinceau.aplat = !pinceau.aplat;
  $('cAplat').setAttribute('aria-pressed', pinceau.aplat);
});

$('cAnnule').addEventListener('click', () => {
  if (atelier.effaces) {
    atelier.carte.illus.traits = atelier.effaces;
    atelier.effaces = null;
  } else {
    atelier.carte.illus.traits.pop();
  }
  redessinePlanche();
  aChange();
});

// « annuler » ramène le dessin
$('cEfface').addEventListener('click', () => {
  atelier.effaces = atelier.carte.illus.traits;
  atelier.carte.illus.traits = [];
  redessinePlanche();
  aChange();
});

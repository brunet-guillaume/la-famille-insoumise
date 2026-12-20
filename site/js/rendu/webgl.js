// Le canvas de la grande carte : un seul rectangle, tout le dessin est fait par le shader.

import { canvas } from '../noyau/dom.js';
import { memoire } from '../noyau/memoire.js';
import { recharge } from '../noyau/recharge.js';
import { reglages } from '../noyau/reglages.js';
import { alerte } from '../jeu/bandeau.js';
import { creeProgramme } from './programme.js';
import { SOMMETS } from './shaders.js';

// gardé après le dessin : on en fait la carte « fantôme »
const OPTIONS = { antialias: false, preserveDrawingBuffer: true };

export const gl = canvas.getContext('webgl2', OPTIONS) || canvas.getContext('webgl', OPTIONS);

if (!gl) {
  const panne = document.querySelector('.panne');
  panne.textContent =
    "Les cartes ne peuvent pas s'afficher ici : l'affichage 3D (WebGL) est bloqué. Essaie avec un autre navigateur ou, sur iPhone, vérifie que le mode Isolement est désactivé.";
  panne.style.animationDelay = '0s';
  throw new Error('WebGL indisponible');
}

// le téléphone a repris la mémoire de la carte graphique : il faut tout redessiner, donc recharger la page
canvas.addEventListener('webglcontextlost', () => {
  const avant = memoire.lit('lfi-gl', 0);
  memoire.ecrit('lfi-gl', Date.now());
  if (Date.now() - avant > 60000) recharge();
  else alerte("L'affichage s'est arrêté", "Ferme l'app, puis rouvre-la.");
});

const { programme, u } = creeProgramme(gl, SOMMETS);
export const uniformes = u;

gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
const sommet = gl.getAttribLocation(programme, 'aPos');
gl.enableVertexAttribArray(sommet);
gl.vertexAttribPointer(sommet, 2, gl.FLOAT, false, 0, 0);

export function redimensionneCanvas() {
  const r = canvas.getBoundingClientRect();
  const densite = Math.min(window.devicePixelRatio || 1, reglages.leger ? 1.5 : 2.5);
  // zoomée, la carte gagne en netteté, mais on plafonne pour garder l'animation fluide sur iPhone
  const k = Math.min(densite, 2000 / r.width);
  const l = Math.round(r.width * k);
  const h = Math.round(r.height * k);
  // à 4 % près : sinon le canvas serait recréé à chaque image dès que la carte penche ou grossit
  if (Math.abs(canvas.width - l) > l * 0.04 || Math.abs(canvas.height - h) > h * 0.04) {
    canvas.width = l;
    canvas.height = h;
  }
  gl.viewport(0, 0, canvas.width, canvas.height);
}

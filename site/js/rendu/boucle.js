// La boucle d'animation : à chaque image, fait bouger la carte et la main, puis redessine la carte.

import { CARTES } from '../donnees/cartes.js';
import { $, canvas, carteEl } from '../noyau/dom.js';
import { doux } from '../noyau/outils.js';
import { sobre } from '../noyau/reglages.js';
import { arcEnCiel } from '../jeu/collection.js';
import { placeEtiquette } from '../jeu/etiquette.js';
import { dessineMain } from '../jeu/eventail.js';
import { animeTrajets, arrivee, courante, enMouvement, texturesVisibles } from '../jeu/navigation.js';
import { EFFETS } from './effets.js';
import { textureDos } from './textures.js';
import { gl, redimensionneCanvas, uniformes } from './webgl.js';
import { face, geste, position, visee, vitesse } from '../gestes/inclinaison.js';
import { animeZoom, zoom } from '../gestes/zoom.js';

const ombre = $('shadow');
const lueur = $('lueur'); // lumière derrière la carte pendant le reflet

let avant = performance.now();
let liberte = 1; // part de l'inclinaison appliquée : réduite pendant que la carte va et vient
let dore = 1; // 1 = doré, le rendu par défaut ; 0 = holo arc-en-ciel, quand la famille est complète
let calme = 0; // retour progressif du balancement automatique, de 0 à 1
let halo = 0; // force de la lueur, sur la même courbe que l'échelle
let echelle = 1; // une seule respiration pendant le reflet, au plus haut quand il est au milieu
let lueurVisible = false;

// reflet qui balaie la carte : quand on la marque comme jouée, pour la carte du jour et pour une carte qu'on
// vient d'ajouter ; s'il complète la famille, il change le doré en arc-en-ciel
export let eclat = null;

export function lanceEclat(complete) {
  if (sobre()) return;
  lueur.style.setProperty('--fc', CARTES[courante].couleur);
  lueur.classList.toggle('arc', complete);
  eclat = { t: 0, duree: complete ? 2.4 : 1.7, gros: complete ? 0.09 : 0.06 };
}

function avanceEclat(dt) {
  if (!eclat) return;
  eclat.t += dt / eclat.duree;
  if (!arrivee && eclat.t < 1) return;
  if (!arrivee) dore = arcEnCiel(courante) ? 0 : 1;
  eclat = null;
}

// vers où la carte doit pencher : le doigt, le balancement d'attente, ou le mouvement du reflet
function inclinaisonVoulue(maintenant, dt) {
  const libre = !geste.enCours && !geste.capteur;
  const attente = libre && !sobre() && maintenant - geste.dernier > 2500;
  let { x, y } = visee;
  calme = attente && !eclat ? Math.min(1, calme + dt / 4) : 0; // revient peu à peu, en 4 secondes
  if (attente) {
    // balancement discret, sinon la perspective décentre la carte
    const s = maintenant / 1000;
    x = Math.sin(s * 0.9) * 0.22 * doux(calme);
    y = Math.sin(s * 0.63 + 1.1) * 0.18 * doux(calme);
  }
  avanceEclat(dt);
  if (eclat && libre) {
    // la carte se penche d'un côté puis de l'autre, et s'amortit jusqu'à l'arrêt complet
    const fin = 1 - doux(Math.max(0, (eclat.t - 0.5) / 0.5));
    x = -Math.sin(eclat.t * 2 * Math.PI) * 0.5 * fin;
    y = Math.sin(eclat.t * Math.PI) * 0.3 * fin;
  }
  return { x, y };
}

// ressort amorti : la carte rejoint l'inclinaison voulue
function penche(voulue, dt) {
  const k = geste.prise ? 420 : EFFETS.ressort;
  const c = 2 * Math.sqrt(k) * (geste.prise ? 0.85 : EFFETS.amorti);
  for (const axe of ['x', 'y']) {
    vitesse[axe] += ((voulue[axe] - position[axe]) * k - vitesse[axe] * c) * dt;
    position[axe] += vitesse[axe] * dt;
  }
}

// retournement : un ressort à part, un peu plus lent et avec un léger rebond
function tourne(dt) {
  face.vitesse += ((face.visee - face.angle) * 70 - face.vitesse * 11) * dt;
  face.angle += face.vitesse * dt;
}

function placeCarte(trajet, auDos) {
  const { epaisseur, angleMax } = EFFETS;
  const t = trajet || { x: 0, y: 0, rz: 0, s: 1, rx: 0 };
  const penchant = (liberte / Math.max(1, zoom.z * zoom.z)) * angleMax;
  carteEl.style.transform =
    `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.z}) ` +
    `translate3d(${t.x}px, ${t.y}px, 0px) rotateZ(${t.rz}deg) scale(${t.s * echelle}) rotateX(${t.rx}deg) ` +
    `rotateY(${face.angle + position.x * penchant}deg) rotateX(${-position.y * 0.8 * penchant}deg)`;
  carteEl.style.visibility = t.cachee ? 'hidden' : 'visible';
  canvas.style.transform = `translateZ(${auDos ? -(epaisseur + 0.5) : 0.5}px)`;

  const sens = auDos ? -1 : 1;
  ombre.style.opacity = arrivee ? 0.2 : 1;
  ombre.style.transform = `translateZ(${auDos ? 40 + epaisseur : -40}px) translate(${-position.x * 18 * sens}px, ${-position.y * 14 + 14}px)`;

  if (halo <= 0.004 && !lueurVisible) return; // rien à écrire le reste du temps
  lueurVisible = halo > 0.004;
  lueur.style.opacity = lueurVisible ? (halo * 0.6).toFixed(3) : 0;
  // collée à la carte, sinon la perspective la décale
  lueur.style.transform = `translateZ(${auDos ? 3.5 : -(epaisseur + 3)}px) scale(${(0.96 + halo * 0.04).toFixed(4)})`;
}

function dessineCarte(maintenant, auDos) {
  if (!texturesVisibles) return gl.clear(gl.COLOR_BUFFER_BIT);
  if (auDos && !textureDos) return;
  const u = uniformes;
  const { lumiere } = EFFETS;
  const x = auDos ? -position.x : position.x;
  const { y } = position;
  redimensionneCanvas();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, texturesVisibles.masque);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, auDos ? textureDos : texturesVisibles.face);
  gl.uniform1f(u.uBack, auDos ? 1 : 0);
  // au dos, la lumière vient du haut à gauche : au centre, elle brûlait le visage
  const lumiereX = 0.5 - x * 0.75 * lumiere - (auDos ? 0.34 : 0);
  const lumiereY = 0.5 - y * 0.75 * lumiere - (auDos ? 0.42 : 0);
  gl.uniform2f(u.uPtr, lumiereX, lumiereY);
  gl.uniform2f(u.uTilt, x * lumiere, y * lumiere);
  gl.uniform1f(u.uTime, maintenant / 1000);
  gl.uniform1f(u.uRare, dore);
  gl.uniform1f(u.uRareB, arcEnCiel(courante) ? 0 : 1);
  gl.uniform1f(u.uEclat, eclat ? doux(eclat.t) : -1);
  gl.uniform1f(u.uLarg, canvas.width);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

export function boucle(maintenant) {
  if (!window.__frozen) requestAnimationFrame(boucle); // en premier : une erreur plus bas n'arrête pas tout
  const dt = Math.min(0.05, (maintenant - avant) / 1000);
  avant = maintenant;

  penche(inclinaisonVoulue(maintenant, dt), dt);
  // départ et arrivée en douceur, sans palier ; la descente est un peu plus lente que la montée
  const souffle = eclat ? Math.sin(Math.PI * Math.pow(eclat.t, 0.85)) ** 2 : 0;
  echelle += (1 + souffle * (eclat ? eclat.gros : 0) - echelle) * Math.min(1, dt * 20);
  halo += (souffle - halo) * Math.min(1, dt * 20);

  const trajet = animeTrajets(dt);
  if (trajet) face.angle = 0;
  else tourne(dt);
  const auDos = Math.cos((face.angle * Math.PI) / 180) < 0;

  // on calme l'inclinaison pendant les trajets, puis on la rend peu à peu (sinon la carte saute à la fin)
  liberte += ((enMouvement() ? 0.3 : 1) - liberte) * Math.min(1, dt * 3);
  if (!eclat) dore += ((arcEnCiel(courante) ? 0 : 1) - dore) * Math.min(1, dt * 4);
  animeZoom(dt);

  placeCarte(trajet, auDos);
  dessineMain(dt);
  placeEtiquette(dt);
  dessineCarte(maintenant, auDos);
}

// pour les captures d'écran des essais : fige l'inclinaison
window.__setTilt = (x, y) => {
  Object.assign(position, { x, y });
  Object.assign(visee, { x, y });
  Object.assign(vitesse, { x: 0, y: 0 });
  geste.dernier = performance.now() + 1e9;
};

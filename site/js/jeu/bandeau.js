// L'annonce au milieu de l'écran (famille complète, carte ajoutée…), avec des confettis aux couleurs des 7
// familles, ou sans confettis quand quelque chose n'a pas marché.

import { $ } from '../noyau/dom.js';
import { borne } from '../noyau/outils.js';
import { reglages, sobre } from '../noyau/reglages.js';
import { couleurFamille, FAMILLES } from './familles.js';

const ETOILE = new Path2D(
  'M0-1L.26-.36.95-.31.42.14.59.81 0 .44-.59.81-.42.14-.95-.31-.26-.36Z', // comme les ★ des cartes
);

const FREIN = 2.5; // résistance de l'air

const toile = $('confetti');
const x = toile.getContext('2d');
let confettis = [];
// taille du calque, fixée au lancement : celle de l'écran change pendant la chute si le clavier s'ouvre
let largeur = 0;
let hauteur = 0;
let enRoute = false;
let avant = 0;
let minuteur = 0;

const hasard = (a, b) => a + Math.random() * (b - a);
const auSort = liste => liste[Math.floor(Math.random() * liste.length)];

function montre(titre, texte, duree) {
  const el = $('toast');
  el.querySelector('b').textContent = titre;
  el.querySelector('span').textContent = texte;
  el.classList.add('on');
  clearTimeout(minuteur);
  minuteur = setTimeout(() => el.classList.remove('on'), duree);
}

export const alerte = (titre, texte) => montre(titre, texte, 6000);

export function bandeau(titre, texte, duree, grand) {
  montre(titre, texte, duree);
  if (!sobre()) lanceConfettis(grand ? 3 : 1, (grand ? 180 : 220) / (reglages.leger ? 3 : 1));
}

// deux canons, de chaque côté en bas, qui visent le haut de l'écran ; plusieurs salves pour les grandes occasions
function lanceConfettis(salves, parSalve) {
  const densite = Math.min(2, devicePixelRatio || 1);
  largeur = innerWidth;
  hauteur = innerHeight;
  toile.width = largeur * densite;
  toile.height = hauteur * densite;
  x.setTransform(densite, 0, 0, densite, 0, 0);
  const couleurs = [...FAMILLES.map((_, f) => couleurFamille(f)), '#f3c95e', '#ffffff'];
  for (let salve = 0; salve < salves; salve++) {
    for (let k = 0; k < parSalve; k++) confettis.push(confetti(k % 2 ? 1 : -1, salve * 0.7, couleurs));
  }
  if (enRoute) return;
  enRoute = true;
  avant = performance.now();
  requestAnimationFrame(animeConfettis);
}

function confetti(cote, retard, couleurs) {
  const portee = Math.min(innerWidth, 900);
  return {
    attente: retard + hasard(0, 0.18),
    x: innerWidth / 2 + cote * portee * 0.52,
    y: innerHeight * 0.8,
    // en pixels par seconde
    vx: -cote * portee * hasard(0.15, 1.75),
    vy: -innerHeight * hasard(0.9, 2.5),
    chute: innerHeight * hasard(0.1, 0.19), // vitesse de chute une fois freiné par l'air
    // va-et-vient d'une feuille qui tombe
    balance: hasard(12, 42),
    rythme: hasard(1.6, 3.4),
    phase: hasard(0, 6.28),
    // rotation, et retournement sur lui-même
    angle: hasard(0, 6.28),
    vAngle: hasard(-2.2, 2.2),
    tour: hasard(0, 6.28),
    vTour: hasard(3, 8),
    largeur: hasard(6, 11),
    forme: Math.random() < 0.16 ? 'etoile' : Math.random() < 0.25 ? 'rond' : 'papier',
    couleur: auSort(couleurs),
    age: 0,
    vie: hasard(4.2, 6.5),
  };
}

// calculé en temps réel : même vitesse sur un écran à 60 ou à 120 images par seconde
function animeConfettis(maintenant) {
  const dt = borne((maintenant - avant) / 1000, 0, 0.05);
  avant = maintenant;
  x.clearRect(0, 0, largeur, hauteur);
  for (const c of confettis) {
    c.attente -= dt;
    if (c.attente > 0) continue;
    bouge(c, dt);
    dessine(c);
  }
  confettis = confettis.filter(c => c.age < c.vie && c.y < hauteur + 40);
  if (confettis.length) {
    requestAnimationFrame(animeConfettis);
    return;
  }
  enRoute = false;
  toile.width = toile.height = 0; // plus rien à l'écran, et la mémoire est rendue
}

// l'air freine l'élan, puis la chute reste lente et régulière
function bouge(c, dt) {
  c.age += dt;
  c.vx -= c.vx * FREIN * dt;
  c.vy += (c.chute - c.vy) * FREIN * dt;
  c.x += c.vx * dt;
  c.y += c.vy * dt;
  c.angle += c.vAngle * dt;
  c.tour += c.vTour * dt;
}

function dessine(c) {
  const flotte = Math.sin(c.phase + c.age * c.rythme) * c.balance * Math.min(1, c.age / 1.2);
  const cote = Math.cos(c.tour);
  x.save();
  // le verso est un peu plus sombre
  x.globalAlpha = borne((c.vie - c.age) / 0.9, 0, 1) * (cote < 0 ? 0.72 : 1);
  x.translate(c.x + flotte, c.y);
  x.rotate(c.angle);
  x.scale(1, Math.max(0.12, Math.abs(cote)));
  x.fillStyle = c.couleur;
  if (c.forme === 'etoile') {
    x.scale(c.largeur * 0.75, c.largeur * 0.75);
    x.fill(ETOILE);
  } else if (c.forme === 'rond') {
    x.beginPath();
    x.arc(0, 0, c.largeur * 0.42, 0, 6.28);
    x.fill();
  } else {
    x.fillRect(-c.largeur / 2, -c.largeur * 0.32, c.largeur, c.largeur * 0.64);
  }
  x.restore();
}

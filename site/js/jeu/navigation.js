// Passer d'une carte à l'autre : la nouvelle sort de la main et vient au centre, l'ancienne y retourne.

import { CARTES } from '../donnees/cartes.js';
import { $, canvas, fantome, scene } from '../noyau/dom.js';
import { accelereEtRalentit, melange, ralentit, rebondit } from '../noyau/outils.js';
import { demasque } from '../noyau/reglages.js';
import { alerte } from './bandeau.js';
import { afficheCollection } from './collection.js';
import { eventail, miniatures, rangeMain } from './eventail.js';
import { groupe } from './familles.js';
import { MAIN, ordonne, RANG, voisine } from './ordre.js';
import { premiereCarte } from './ouverture.js';
import { afficheTitre } from './titre.js';
import { chargeCarte, texturesPretes } from '../rendu/textures.js';
import { face, remetDroite } from '../gestes/inclinaison.js';
import { annuleZoom } from '../gestes/zoom.js';

export let courante = premiereCarte(); // carte affichée en grand
export let choisie = courante; // carte choisie dans la main : change tout de suite, sans attendre l'animation
export let texturesVisibles = null;

export let arrivee = null; // trajet de la nouvelle carte vers le centre
// trajet de l'ancienne vers la main : une image fixe, trop rapide pour qu'on voie ses reflets
let retour = null;
export const enMouvement = () => !!(arrivee || retour);

// attend que la carte soit posée
export async function attendPose() {
  while (enMouvement()) await new Promise(ok => setTimeout(ok, 60));
}

const prechargeVoisines = i => [1, -1].forEach(sens => chargeCarte(voisine(i, sens)).catch(() => {}));

const imageRatee = () => alerte("Cette carte n'a pas pu se charger", 'Vérifie ta connexion, puis réessaie.');

async function affiche(i) {
  const textures = await chargeCarte(i);
  if (i !== choisie) return; // une autre a été choisie entre-temps
  texturesVisibles = textures;
  prechargeVoisines(i);
}

export async function affichePremiereCarte() {
  const i = courante;
  try {
    await affiche(i);
  } catch (e) {
    if (i === choisie) imageRatee();
    const reessaie = () => i === choisie && affiche(i).catch(() => {});
    window.addEventListener('online', reessaie, { once: true });
  }
  afficheTitre(courante);
  miniatures[courante].classList.add('sel');
}

// ---------- changer de carte ----------

// place et taille d'une miniature de la main, par rapport à la grande carte
function poseMiniature(i) {
  const r = miniatures[i].getBoundingClientRect();
  const s = scene.getBoundingClientRect();
  return {
    x: r.left + r.width / 2 - (s.left + s.width / 2),
    y: r.top + r.height / 2 - (s.top + s.height / 2),
    s: eventail.largeur / s.width,
    rz: eventail.places[i].a,
  };
}

// photographie la carte telle qu'elle est affichée, reflets compris, pour la renvoyer dans la main
function renvoie(i) {
  const vers = poseMiniature(i);
  vers.y += eventail.sorties[i] * eventail.hauteur * 0.3; // elle redescend : on vise sa place basse
  fantome.width = canvas.width;
  fantome.height = canvas.height;
  const x = fantome.getContext('2d');
  if (Math.cos((face.angle * Math.PI) / 180) < 0) {
    x.translate(fantome.width, 0); // le dos est dessiné en miroir pour la rotation 3D
    x.scale(-1, 1);
  }
  x.drawImage(canvas, 0, 0);
  fantome.hidden = false;
  retour = { t: 0, duree: 0.42, de: { x: 0, y: 0, s: 1, rz: 0 }, vers };
}

export function choisis(i) {
  annuleZoom();
  if (enMouvement()) return;
  if (i === courante) {
    if (!texturesVisibles) affiche(i).catch(imageRatee); // son image avait raté
    return;
  }
  const ancienne = courante;
  renvoie(ancienne);
  choisie = i;
  arrivee = { t: -0.04, duree: 0.55, de: poseMiniature(i), attendImage: true };
  miniatures[ancienne].classList.remove('sel');
  miniatures[i].classList.add('sel');
  remetDroite();

  const entre = () => {
    courante = i;
    arrivee.attendImage = false;
    afficheTitre(i);
    afficheCollection();
  };
  const pretes = texturesPretes.get(CARTES[i]);
  if (pretes) {
    // cas habituel avec les flèches : on bascule dans la même image, sans trou
    texturesVisibles = pretes;
    entre();
    prechargeVoisines(i);
    return;
  }
  affiche(i).then(entre, () => {
    // image illisible : l'ancienne carte revient
    arrivee = null;
    choisie = ancienne;
    miniatures[i].classList.remove('sel');
    miniatures[ancienne].classList.add('sel');
    imageRatee();
  });
}

export const avance = sens => choisis(voisine(courante, sens));

// change la carte du centre sans animation : sa famille vient d'être masquée, ou la carte modifiée
export async function metAuCentre(i, avant) {
  courante = choisie = i;
  miniatures.forEach((el, k) => el.classList.toggle('sel', k === i));
  if (CARTES[i] !== avant) {
    const textures = await chargeCarte(i).catch(() => null);
    if (courante === i && !arrivee) {
      texturesVisibles = textures; // ratée : rien, plutôt que la carte d'avant sous ce titre
      face.angle = face.vitesse = face.visee = 0;
      if (!textures) imageRatee();
    }
  }
  if (courante === i) prechargeVoisines(i);
  afficheTitre(courante);
  afficheCollection();
}

// une carte choisie ailleurs que dans la main ; si sa famille est masquée, la réaffiche et renvoie vrai
export async function montre(i) {
  const masquee = RANG[i] == null;
  if (masquee) {
    demasque(groupe(i));
    await refaitMain();
  }
  if (i !== courante) choisis(i);
  return masquee;
}

// après un réglage : la carte du centre reste, sauf si elle n'est plus dans la main
export async function refaitMain() {
  await attendPose();
  const rang = RANG[courante] ?? 0;
  ordonne();
  rangeMain();
  const i = RANG[courante] == null ? MAIN[Math.min(rang, MAIN.length - 1)] : courante;
  await metAuCentre(i, CARTES[courante]);
}

// ---------- trajets, calculés à chaque image ----------

function animeRetour(dt) {
  retour.t += dt;
  const p = accelereEtRalentit(Math.min(1, retour.t / retour.duree));
  const { de, vers } = retour;
  const x = melange(de.x, vers.x, p);
  const y = melange(de.y, vers.y, p);
  fantome.style.transform = `translate3d(${x}px, ${y}px, 0) rotateZ(${melange(de.rz, vers.rz, p)}deg) scale(${melange(de.s, vers.s, p)})`;
  fantome.style.opacity = String(1 - Math.max(0, (p - 0.85) / 0.15));
  if (retour.t < retour.duree) return;
  retour = null;
  fantome.hidden = true;
}

// renvoie la place de la carte qui arrive, ou null si elle est posée
export function animeTrajets(dt) {
  if (retour) animeRetour(dt);
  if (!arrivee) return null;
  const { de } = arrivee;
  if (arrivee.attendImage) return { ...de, rx: 0, cachee: true };
  arrivee.t += dt;
  if (arrivee.t >= arrivee.duree) {
    arrivee = null;
    return null;
  }
  const p = Math.max(0, arrivee.t / arrivee.duree);
  const q = ralentit(p);
  return {
    x: melange(de.x, 0, rebondit(p)),
    y: melange(de.y, 0, q) - Math.sin(Math.PI * p) * 30,
    rz: melange(de.rz, 0, q),
    s: melange(de.s, 1, q),
    rx: (1 - q) * 28,
  };
}

$('prevBtn').addEventListener('click', () => avance(-1));
$('nextBtn').addEventListener('click', () => avance(1));

// Premiers gestes : au premier lancement, des choses à faire l'une après l'autre. Relançable depuis l'aide.

import { $, mainEl, plateau, scene } from '../noyau/dom.js';
import { memoire } from '../noyau/memoire.js';
import { cartesJouees } from '../jeu/collection.js';
import { eventail } from '../jeu/eventail.js';
import { cleCarte } from '../jeu/familles.js';
import { arrivee, courante } from '../jeu/navigation.js';
import { parLien } from '../jeu/ouverture.js';
import { eclat } from '../rendu/boucle.js';
import { face, geste, retourne } from '../gestes/inclinaison.js';
import { fenetreOuverte, fermeFenetre } from '../fenetres/fenetres.js';
import { bulle, doigt, entoure } from './bulle.js';

const souris = matchMedia('(hover: hover) and (pointer: fine)').matches;
const TOUCHE = souris ? 'Clique sur' : 'Touche';

// geste : mouvement du doigt ; cible : bouton entouré ; fenetre : l'étape est faite quand on l'a ouverte puis
// refermée ; haut : bulle en haut de la carte
const ETAPES = [
  {
    geste: 'main',
    texte: souris
      ? 'Passe la souris sur la main, puis clique sur une carte'
      : 'Glisse ton doigt sur la main, puis lâche sur une carte',
  },
  {
    geste: 'penche',
    texte: souris
      ? 'Bouge la souris sur la carte : elle penche'
      : 'Glisse ton doigt sur la carte : elle penche',
  },
  { geste: 'touche', texte: souris ? 'Clique dessus pour la retourner' : 'Touche-la pour la retourner' },
  {
    cible: 'infoBtn',
    fenetre: 'infoSheet',
    haut: true,
    texte: `${TOUCHE} le i pour lire les arguments en grand`,
  },
  {
    cible: 'rechBtn',
    fenetre: 'rechSheet',
    texte: `Un mot entendu à table ? ${TOUCHE} la loupe pour trouver la carte qui répond`,
  },
  {
    cible: 'playQuick',
    texte: `Tu l'as sortie à table ? ${souris ? 'Clique' : 'Touche'} ici pour la marquer comme jouée`,
  },
  // suite : même point que l'étape d'avant
  {
    cible: 'colBtn',
    fenetre: 'colSheet',
    haut: true,
    suite: true,
    texte: `${TOUCHE} les points : ta collection, et les familles à compléter`,
  },
];

const NB_POINTS = ETAPES.filter(e => !e.suite).length;
let enCours = -1;
let chemin = 0;
let dernierPoint = null;
let visageAvant = 0;
let minuteur = 0;
let ouverte = false;
bulle.querySelector('i').append(...Array.from({ length: NB_POINTS }, () => document.createElement('span')));

function placeGuide() {
  if (enCours < 0) return;
  const { geste, cible, haut } = ETAPES[enCours];
  const carte = scene.getBoundingClientRect();
  const main = mainEl.getBoundingClientRect();
  bulle.style.top = haut ? $('partBtn').getBoundingClientRect().bottom + 14 + 'px' : 'auto';
  bulle.style.bottom = haut ? 'auto' : innerHeight - carte.bottom + 16 + 'px';
  if (cible) return entoure($(cible));
  bulle.style.left = '';
  Object.assign(doigt.style, {
    width: '',
    height: '',
    left: innerWidth / 2 + 'px',
    top: (geste === 'main' ? main.top + 70 + eventail.hauteur * 0.4 : carte.top + carte.height * 0.42) + 'px',
  });
}

function montreEtape(k) {
  // déjà jouée : rien à marquer
  if (ETAPES[k].cible === 'playQuick' && cartesJouees.has(cleCarte(courante))) k++;
  enCours = k;
  chemin = 0;
  dernierPoint = null;
  visageAvant = face.visee;
  ouverte = false;
  clearTimeout(minuteur);
  bulle.hidden = doigt.hidden = false;
  bulle.classList.remove('on', 'fin', 'astuce');
  doigt.className = 'doigt pause';
  minuteur = setTimeout(
    () => {
      const e = ETAPES[k];
      const points = ETAPES.slice(0, k + 1).filter(q => !q.suite).length;
      bulle.querySelector('b').textContent = e.texte;
      bulle.querySelectorAll('i span').forEach((s, q) => s.classList.toggle('on', q < points));
      placeGuide();
      bulle.offsetWidth;
      bulle.classList.add('on');
      doigt.className = 'doigt ' + (e.geste || 'vise');
    },
    k ? 650 : 50,
  );
}

function termine(merci) {
  enCours = -1;
  clearTimeout(minuteur);
  doigt.hidden = true;
  memoire.ecrit('lfi-accueil', 'vu');
  if (!merci) {
    bulle.classList.remove('on');
    minuteur = setTimeout(() => {
      if (!bulle.classList.contains('astuce')) bulle.hidden = true;
    }, 300);
    return;
  }
  bulle.querySelector('b').textContent = 'À toi de jouer ! Pour revoir les gestes : le ? en haut à gauche.';
  bulle.classList.add('fin');
  bulle.style.left = '';
  bulle.style.top = 'auto';
  bulle.style.bottom = innerHeight - scene.getBoundingClientRect().bottom + 16 + 'px';
  bulle.hidden = false;
  bulle.offsetWidth;
  bulle.classList.add('on');
  minuteur = setTimeout(() => {
    if (!bulle.classList.contains('astuce')) termine(); // une astuce a pu prendre la place
  }, 4200);
}

const etapeFaite = k => {
  if (enCours === k) k + 1 < ETAPES.length ? montreEtape(k + 1) : termine(true);
};

bulle.querySelector('button').addEventListener('click', () => termine());
mainEl.addEventListener('pointerup', () => etapeFaite(0));

// pencher : assez de chemin parcouru sur la carte, au doigt ou à la souris
plateau.addEventListener('pointermove', e => {
  if (enCours !== 1 || !(geste.enCours || e.pointerType === 'mouse')) return;
  if (dernierPoint) chemin += Math.hypot(e.clientX - dernierPoint[0], e.clientY - dernierPoint[1]);
  dernierPoint = [e.clientX, e.clientY];
  if (souris && chemin > 500) etapeFaite(1);
});

window.addEventListener('pointerdown', () => {
  if (enCours >= 0 && ETAPES[enCours].geste) doigt.classList.add('pause');
});

window.addEventListener('pointerup', () => {
  if (enCours < 0 || !ETAPES[enCours].geste) return;
  dernierPoint = null;
  setTimeout(() => doigt.classList.remove('pause'), 900);
  if (enCours === 1 && chemin > 60) {
    etapeFaite(1);
  } else if (enCours === 2) {
    setTimeout(() => {
      if (face.visee !== visageAvant) etapeFaite(2);
    }, 60);
  }
});

window.addEventListener('fenetre', e => {
  if (enCours < 0 || !ETAPES[enCours].fenetre) return;
  const k = enCours;
  if (e.detail === ETAPES[k].fenetre) {
    ouverte = true;
    bulle.classList.remove('on');
    doigt.classList.add('pause');
  } else if (!e.detail && ouverte) {
    // refermée pour de bon, pas remplacée par une autre
    setTimeout(() => {
      if (!fenetreOuverte) etapeFaite(k);
    }, 350);
  }
});

// après le reflet
window.addEventListener('jouee', () => {
  if (enCours < 0 || ETAPES[enCours].cible !== 'playQuick') return;
  const k = enCours;
  bulle.classList.remove('on');
  doigt.classList.add('pause');
  setTimeout(etapeFaite, 1900, k);
});

window.addEventListener('resize', placeGuide);

export const guideActif = () => enCours >= 0;

function lanceGuide() {
  termine();
  fermeFenetre();
  if (face.visee) retourne();
  setTimeout(montreEtape, 450, 0);
}

$('guideBtn').addEventListener('click', lanceGuide);

// seulement à la toute première visite, et pas si on vient lire la carte d'un lien
export function proposeGuide() {
  const CLES = ['lfi-accueil', 'lfi-played', 'lfi-reglages', 'lfi-install', 'lfi-app'];
  if (parLien >= 0 || CLES.some(cle => memoire.lit(cle, null) !== null)) return;
  // pas par-dessus une carte reçue, ni pendant le reflet du jour
  const attend = () => {
    if (fenetreOuverte || arrivee || eclat) setTimeout(attend, 600);
    else lanceGuide();
  };
  setTimeout(attend, 2200);
}

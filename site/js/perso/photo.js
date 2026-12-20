// La photo de la carte : ouverture, cadrage au doigt, choix du style.

import { $, respire, texteBouton } from '../noyau/dom.js';
import { chargeImage, enBlob } from '../noyau/outils.js';
import { aChange } from './apercu.js';
import { atelier, illustrationCarte, LARGEUR_CADRE, STYLES, teintes } from './atelier.js';
import { caleDessin, compose, echelleCalcul, largeurCalcul, planche, redessinePlanche } from './cadre.js';
import * as CartePerso from './modele.js';

export let compression = Promise.resolve(); // photo en train de s'ouvrir, puis d'être rangée dans la carte
let dernierCalcul = 0;

function ditOccupe(texte) {
  $('cOccupe').textContent = texte || $('cOccupe').textContent;
  $('cFenetre').classList.toggle('occupe', !!texte);
}

// long calcul annoncé sur la photo ; si un autre arrive entre-temps, seul le dernier est fait
async function occupe(texte, travail) {
  const n = ++dernierCalcul;
  ditOccupe(texte);
  await respire();
  if (n !== dernierCalcul) return;
  try {
    travail();
  } finally {
    ditOccupe('');
  }
}

export const restyle = () =>
  occupe('Style en cours…', () => {
    if (!atelier.carte) return;
    compose();
    aChange();
  });

// l'iPhone met parfois plusieurs secondes à préparer la photo avant de la donner à la page
const attendPhoto = texte => {
  texteBouton('cChoisir', texte || 'Choisir une photo', texte);
  ditOccupe(atelier.photo && texte);
};

// ----- photo : cadrage au doigt, puis style -----
export const doigts = new Map();
let serieVignettes = 0;
let minuteurVignettes = 0;
const hauteurCalcul = () => Math.round(atelier.hauteur * echelleCalcul);

export function vignettes() {
  clearTimeout(minuteurVignettes);
  const n = ++serieVignettes;
  minuteurVignettes = setTimeout(() => {
    const l = 200;
    const h = Math.round((l * atelier.hauteur) / LARGEUR_CADRE);
    const suite = k => {
      if (n !== serieVignettes || k >= STYLES.length || !atelier.photo) return;
      CartePerso.peinture(
        { ...illustrationCarte(), style: STYLES[k][0] },
        teintes(),
        l,
        h,
        $('cStyles').children[k].firstChild,
      );
      $('cStyles').children[k].classList.remove('vide');
      setTimeout(suite, 0, k + 1);
    };
    suite(0);
  }, 250);
}

function borneCadrage() {
  const i = atelier.carte.illus;
  const k =
    Math.max(largeurCalcul / atelier.photo.photo.width, hauteurCalcul() / atelier.photo.photo.height) *
    i.zoom;
  const dx = largeurCalcul / 2 / (atelier.photo.photo.width * k);
  const dy = hauteurCalcul() / 2 / (atelier.photo.photo.height * k);
  i.x = Math.min(1 - dx, Math.max(dx, i.x));
  i.y = Math.min(1 - dy, Math.max(dy, i.y));
  return k;
}

export const finCadrage = () => {
  atelier.enGeste = false;
  restyle();
  vignettes();
};

export function saisitPhoto(e) {
  ditOccupe('');
  if (!doigts.size) caleDessin();
  doigts.set(e.pointerId, [e.clientX, e.clientY]);
  atelier.enGeste = true;
}

export function glissePhoto(e) {
  const av = [...doigts.values()];
  const m0 = av.reduce((s, p) => [s[0] + p[0] / av.length, s[1] + p[1] / av.length], [0, 0]);
  const d0 = av.length > 1 ? Math.hypot(av[0][0] - av[1][0], av[0][1] - av[1][1]) : 0;
  doigts.set(e.pointerId, [e.clientX, e.clientY]);
  const ap = [...doigts.values()];
  const m1 = ap.reduce((s, p) => [s[0] + p[0] / ap.length, s[1] + p[1] / ap.length], [0, 0]);
  if (d0) {
    atelier.carte.illus.zoom = Math.min(
      4,
      Math.max(1, (atelier.carte.illus.zoom * Math.hypot(ap[0][0] - ap[1][0], ap[0][1] - ap[1][1])) / d0),
    );
    $('cZoom').value = atelier.carte.illus.zoom;
  }
  const ech = largeurCalcul / planche.getBoundingClientRect().width;
  const k = borneCadrage();
  atelier.carte.illus.x -= ((m1[0] - m0[0]) * ech) / (atelier.photo.photo.width * k);
  atelier.carte.illus.y -= ((m1[1] - m0[1]) * ech) / (atelier.photo.photo.height * k);
  borneCadrage();
  redessinePlanche();
}

$('cZoom').addEventListener('input', e => {
  caleDessin();
  atelier.enGeste = true;
  atelier.carte.illus.zoom = +e.target.value;
  borneCadrage();
  redessinePlanche();
});

$('cZoom').addEventListener('change', finCadrage);

for (const id of ['cChoisir', 'cChanger']) {
  $(id).addEventListener('click', () => {
    attendPhoto('En attente de ta photo…');
    $('cFichier').click();
  });
}

$('cFichier').addEventListener('cancel', () => attendPhoto(''));

export async function ouvrePhoto(source) {
  const url = URL.createObjectURL(source);
  try {
    const i = await chargeImage(url);
    const k = Math.min(1, 1920 / Math.max(i.naturalWidth, i.naturalHeight));
    const c = document.createElement('canvas');
    const x = c.getContext('2d');
    c.width = Math.round(i.naturalWidth * k);
    c.height = Math.round(i.naturalHeight * k);
    x.imageSmoothingQuality = 'high';
    x.drawImage(i, 0, 0, c.width, c.height);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const refusePhoto = texte => {
  $('cAlerte').textContent = atelier.rappel = texte;
};

function retirePhoto() {
  caleDessin();
  oubliePhoto();
  atelier.carte.illus.photo = null;
  montreOnglet('photo');
  redessinePlanche();
  aChange();
}

$('cRetire').addEventListener('click', retirePhoto);

async function recoitPhoto(f) {
  const { carte } = atelier;
  $('cAlerte').textContent = '';
  attendPhoto('Ouverture de la photo…');
  await respire();
  let image;
  try {
    image = await ouvrePhoto(f);
  } catch (e) {
    attendPhoto('');
    refusePhoto('Cette photo ne peut pas être ouverte ici. Essaie avec une image JPEG ou PNG.');
    return;
  }
  if (atelier.carte !== carte) return attendPhoto(''); // une autre carte a été ouverte entre-temps
  texteBouton('cChoisir', 'Choisir une photo');
  caleDessin();
  oubliePhoto();
  const photo = (atelier.photo = { photo: image });
  Object.assign(carte.illus, { photo: null, x: 0.5, y: 0.5, zoom: 1 });
  [...$('cStyles').children].forEach(b => b.classList.add('vide'));
  atelier.enGeste = true;
  montreOnglet('photo');
  compose(); // la photo s'affiche tout de suite, son style arrive juste après
  await respire();
  if (photo !== atelier.photo) return;
  const fichier = enBlob(image, 'image/jpeg', 0.88);
  finCadrage();
  try {
    const b = await fichier;
    if (photo === atelier.photo) carte.illus.photo = b;
  } catch (e) {
    if (photo !== atelier.photo) return;
    retirePhoto();
    refusePhoto("Ta photo n'a pas pu être gardée. Choisis-la de nouveau, ou prends-en une plus petite.");
  }
}

$('cFichier').addEventListener('change', e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (f) compression = recoitPhoto(f);
  else attendPhoto('');
});

// rend tout de suite la mémoire des images, et abandonne les calculs en cours
export function oubliePhoto() {
  dernierCalcul++;
  ditOccupe('');
  if (atelier.photo) {
    atelier.photo.photo.width = 0;
    if (atelier.photo.prete) atelier.photo.prete.c.width = 0;
  }
  atelier.photo = null;
  serieVignettes++;
}

export function montreOnglet(mode) {
  atelier.carte.illus.mode = mode;
  $('cDessin').hidden = mode !== 'dessin';
  $('cPhoto').hidden = mode !== 'photo';
  $('cTabDessin').setAttribute('aria-selected', mode === 'dessin');
  $('cTabPhoto').setAttribute('aria-selected', mode === 'photo');
  $('cReglages').hidden = !atelier.photo;
  $('cChoisir').hidden = !!atelier.photo;
  $('cZoom').value = atelier.carte.illus.zoom;
  planche.classList.toggle('cadre', mode === 'photo' && !!atelier.photo);
  planche.setAttribute(
    'aria-label',
    mode === 'dessin'
      ? 'Zone de dessin'
      : atelier.photo
        ? 'Cadrage : glisse la photo pour la déplacer'
        : 'Illustration',
  );
}

$('cTabDessin').addEventListener('click', () => montreOnglet('dessin'));
$('cTabPhoto').addEventListener('click', () => montreOnglet('photo'));

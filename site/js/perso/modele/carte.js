// Rendu d'une carte perso, aux cotes des vraies cartes.
// rendre(donnees) → { image, masque, trop, echelle, hauteur }
//   donnees : { nom, num, famille: indice 0-6 ou { nom, couleur }, idee, args: [1 à 4 textes], illus }
//   illus   : { photo: image ou canvas, x, y, zoom, style, traits: [{ c, e, p: [[x, y], …], plein }], h0 }
//   masque  : R = fond extérieur, G = pastille du numéro, B = illustration, comme site/cards/NN-mask.png

import { COULEURS, ENCRE, nuances, sombre } from './couleurs.js';
import { dessin, illustration } from './illustration.js';

import {
  capitale,
  coupeEnDeux,
  largeur,
  lignesFamille,
  majuscules,
  paragraphe,
  POLICES,
  propre,
} from './typographie.js';

const LARGEUR_CARTE = 1241;
const HAUTEUR_CARTE = 1749;

// * = ligne en très gras
const TITRES = [
  ['FAMILLE DES', '*DÉGOÛTÉS'],
  ['FAMILLE DES', '*« EN MÊME', '*TEMPS »'],
  ['FAMILLE DES', '*« OUI,', '*MAIS… »'],
  ['FAMILLE QUI SE FAIT DU', '*SOUCI', 'POUR LES PLUS RICHES'],
  ['FAMILLE ACCRO AUX', '*TIKTOKS', 'DE BARDELLA'],
  ['FAMILLE QUI REGARDE TROP LA', '*TÉLÉ'],
  ['FAMILLE QUI NE PARLE PAS DE', '*POLITIQUE'],
];

// ---------- dessin ----------
export function rectangleArrondi(x, g, h, d, b, r) {
  x.beginPath();
  x.moveTo(g + r, h);
  x.arcTo(d, h, d, b, r);
  x.arcTo(d, b, g, b, r);
  x.arcTo(g, b, g, h, r);
  x.arcTo(g, h, d, h, r);
  x.closePath();
}

function cadre(x, C, g, h, d, b, fond, r = 20) {
  rectangleArrondi(x, g, h, d, b, r);
  x.fillStyle = fond;
  x.fill();
  x.lineWidth = 10;
  x.strokeStyle = C.trait;
  x.stroke();
}

function etoile(x, cx, cy, r) {
  x.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const q = k % 2 ? r * 0.46 : r;
    x.lineTo(cx + q * Math.cos(a), cy + q * Math.sin(a));
  }
  x.closePath();
  x.lineJoin = 'round';
  x.lineWidth = 3;
  x.strokeStyle = x.fillStyle = ENCRE;
  x.fill();
  x.stroke();
}

// ---------- carte ----------
let masqueIgnore;

// « sur » : canvas à réutiliser ; sans masque, il n'est pas calculé
export function rendre(d, sur = {}) {
  const perso = typeof d.famille === 'object';
  const C = perso ? nuances(d.famille.couleur) : COULEURS[d.famille];
  const image = sur.image || document.createElement('canvas');
  const masque = sur.image && !sur.masque ? null : sur.masque || document.createElement('canvas');
  image.width = LARGEUR_CARTE;
  image.height = HAUTEUR_CARTE;
  if (masque) {
    masque.width = LARGEUR_CARTE;
    masque.height = HAUTEUR_CARTE;
  }
  const x = image.getContext('2d');
  const m = masque
    ? masque.getContext('2d')
    : (masqueIgnore ||= document.createElement('canvas').getContext('2d'));
  x.textBaseline = 'alphabetic';
  x.textAlign = 'left';
  x.fillStyle = C.fond;
  x.fillRect(0, 0, LARGEUR_CARTE, HAUTEUR_CARTE);
  m.fillStyle = '#f00';
  m.fillRect(0, 0, LARGEUR_CARTE, HAUTEUR_CARTE);
  const noir = (g, h, r, b, a = 24) => {
    rectangleArrondi(m, g - 5, h - 5, r + 5, b + 5, a);
    m.fillStyle = '#000';
    m.fill();
  };

  // titres : lignes centrées, chacune ajustée à la largeur du cadre, puis réduites ensemble si elles sont
  // trop hautes
  const titre = (lignes, cx, cy, large, haut, fond) => {
    const l = lignes.map(t => {
      const gros = t[0] === '*';
      const s = gros ? t.slice(1) : t;
      const p = gros ? POLICES.titre : POLICES.famille;
      return { gros, s, p, cap: Math.min(gros ? 60 : 38, (large / largeur(s, p, 1)) * capitale(p)) };
    });
    const mini = Math.min(...l.filter(q => q.gros).map(q => q.cap));
    for (const q of l) if (q.gros) q.cap = mini;
    const ecart = 14;
    const k = Math.min(1, (haut - ecart * (l.length - 1)) / l.reduce((n, q) => n + q.cap, 0));
    let y = cy - (l.reduce((n, q) => n + q.cap * k, 0) + ecart * (l.length - 1)) / 2;
    for (const q of l) {
      const corps = (q.cap * k) / capitale(q.p);
      y += q.cap * k;
      x.font = `${corps}px ${q.p}`;
      const px = cx - largeur(q.s, q.p, corps) / 2;
      // accents détourés, comme dans le kit
      if (q.gros && l.length > 1) {
        x.lineJoin = 'round';
        x.lineWidth = 8;
        x.strokeStyle = fond;
        x.strokeText(q.s, px, y);
      }
      x.fillStyle = ENCRE;
      x.fillText(q.s, px, y);
      y += ecart;
    }
  };
  cadre(x, C, 63, 82, 528, 244, C.clair);
  noir(63, 82, 528, 244);
  cadre(x, C, 755, 82, 1178, 244, C.fond);
  noir(755, 82, 1178, 244);
  const nom = majuscules(propre(d.nom));
  titre(
    coupeEnDeux(nom, 15).map(l => '*' + l),
    295.5,
    163,
    413,
    128,
    C.clair,
  );
  titre(perso ? lignesFamille(d.famille.nom) : TITRES[d.famille], 966.5, 163.5, 384, 126, C.fond);

  // pastille du numéro
  const disque = (c, r, f) => {
    c.beginPath();
    c.arc(643, 141, r, 0, 7);
    c.fillStyle = f;
    c.fill();
  };
  disque(x, 112, C.trait);
  disque(x, 102, C.moyen);
  disque(x, 85, C.trait);
  disque(x, 75, C.clair);
  disque(m, 112, '#000');
  disque(m, 102, '#0f0');
  disque(m, 85, '#000');
  const num = String(d.num);
  const cn = Math.min(66 / capitale(POLICES.chiffre), 118 / largeur(num, POLICES.chiffre, 1));
  x.font = m.font = `${cn}px ${POLICES.chiffre}`;
  const mt = x.measureText(num);
  const nx = 643 - (mt.actualBoundingBoxRight - mt.actualBoundingBoxLeft) / 2;
  const ny = 141.5 + (cn * capitale(POLICES.chiffre)) / 2;
  x.lineJoin = 'round';
  x.lineWidth = 9;
  x.strokeStyle = C.trait;
  x.strokeText(num, nx, ny);
  x.fillStyle = C.moyen;
  x.fillText(num, nx, ny);
  m.fillStyle = '#0f0';
  m.fillText(num, nx, ny);

  // « pense que… » : une ligne, ou deux équilibrées si elle est trop longue
  const ci = 27 / capitale(POLICES.texte);
  const idee = propre(d.idee);
  const li = largeur(idee, POLICES.texte, ci) > 1060 ? coupeEnDeux(idee, 0) : [idee];
  const wi = Math.max(...li.map(l => largeur(l, POLICES.texte, ci)));
  const kI = Math.min(1, 1060 / wi);
  const dec = (li.length - 1) * 38;
  cadre(x, C, 65, 267, 65 + Math.max(60, wi * kI) + 44, 335 + dec, C.clair, 14);
  noir(65, 267, 65 + Math.max(60, wi * kI) + 44, 335 + dec, 18);
  x.fillStyle = ENCRE;
  x.font = `${ci * kI}px ${POLICES.texte}`;
  li.forEach((l, i) => x.fillText(l, 87, 313 + i * 38));

  // arguments : l'illustration rétrécit d'abord, puis le texte ; « trop » quand ça ne tient plus lisiblement
  const haut = 359 + dec;
  const args = d.args.map(propre).filter(Boolean);
  const place = 1712 - 52 - (haut + 26) - 43;
  let e;
  let blocs;
  let texteH;
  let illusH;
  const essai = k => {
    e = k;
    const corps = (31.5 * k) / capitale(POLICES.texte);
    blocs = args.map(a => paragraphe(a, corps, 918).lignes);
    texteH =
      blocs.reduce((n, b) => n + b.length, 0) * 49.2 * k + (args.length - 1) * 25 * k - (49.2 - 31.5) * k;
    illusH = place - texteH;
    return illusH;
  };
  essai(1);
  // peu de texte : plus gros, plutôt qu'un grand vide
  for (let k = 1.03; illusH > 640 && k < 1.32; k += 0.03) essai(k);
  // beaucoup de texte : l'illustration rétrécit, puis le texte
  for (let k = 0.98; illusH < 330 && k > 0.71; k -= 0.02) essai(k);
  const trop = illusH < 230;
  for (let k = e; illusH < 230 && k > 0.5; k -= 0.02) essai(k);
  const reste = Math.max(0, illusH - 700);
  illusH = Math.max(120, illusH - reste);

  cadre(x, C, 63, haut, 1175, 1712, C.clair);
  noir(63, haut, 1175, 1712);
  const i0 = haut + 26;
  const i1 = i0 + illusH;
  cadre(x, C, 91, i0, 1147, i1, C.moyen);
  rectangleArrondi(m, 86, i0 - 5, 1152, i1 + 5, 24);
  m.fillStyle = '#00f';
  m.fill();
  cadre(x, C, 108, i0 + 18, 1131, i1 - 17, C.moyen, 14);
  const il = 1013;
  const ih = Math.round(illusH - 45);
  x.save();
  rectangleArrondi(x, 113, i0 + 23, 1126, i0 + 23 + ih, 10);
  x.clip();
  const im = illustration(d.illus, C, il, ih, d.rapide, d.q);
  x.drawImage(im, 113, i0 + 23, il, ih);
  x.translate(113, i0 + 23);
  dessin(x, d.illus, C, ih);
  x.restore();
  if (!d.illus || !d.illus.prete || d.illus.prete.c !== im) im.width = 0;

  const corps = (31.5 * e) / capitale(POLICES.texte);
  const esp = largeur(' ', POLICES.texte, corps);
  x.font = `${corps}px ${POLICES.texte}`;
  let y = i1 + 43 + 31.5 * e + reste / 2;
  for (const b of blocs) {
    etoile(x, 151, y - 15.75 * e + ((b.length - 1) * 49.2 * e) / 2, 23);
    x.fillStyle = ENCRE;
    for (const l of b) {
      const s = l.mots.reduce((n, q) => n + largeur(q, POLICES.texte, corps), 0);
      const j = (918 - s) / (l.mots.length - 1);
      const ec = l.naturel || l.mots.length < 2 || j > esp * 4.5 ? esp : j;
      let px = 216;
      for (const q of l.mots) {
        x.fillText(q, px, y);
        px += largeur(q, POLICES.texte, corps) + ec;
      }
      y += 49.2 * e;
    }
    y += 25 * e;
  }

  // mention obligatoire, posée sur le bas du cadre
  const mention = 'CARTE PERSO';
  const cm = 17 / capitale(POLICES.famille);
  const wm = largeur(mention, POLICES.famille, cm);
  // couleur de famille très sombre : un fond plus clair, sinon la mention ne se lit pas
  cadre(x, C, 1135 - wm - 36, 1692, 1135, 1731, sombre(C.fond) ? C.clair : C.fond, 12);
  noir(1135 - wm - 36, 1692, 1135, 1731, 16);
  x.fillStyle = ENCRE;
  x.font = `${cm}px ${POLICES.famille}`;
  x.fillText(mention, 1135 - wm - 18, 1720);
  return { image, masque, trop, echelle: e, hauteur: ih };
}

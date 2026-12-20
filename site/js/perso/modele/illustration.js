// L'illustration d'une carte : la photo cadrée et son style, ou un aplat tramé, puis le dessin par-dessus.

import { mele } from './couleurs.js';
import { colore, enDessin, enPoints, gris, REGLAGES_STYLES } from './styles.js';

// trame du kit : points en quinconce, à 45°, un tous les 11 px
function trame(x, l, h, couleur, force, q = 1) {
  const t = document.createElement('canvas');
  t.width = t.height = 16;
  const y = t.getContext('2d');
  y.fillStyle = couleur;
  for (const [a, c] of [
    [4, 4],
    [12, 12],
  ]) {
    y.beginPath();
    y.arc(a, c, 3.3, 0, 7);
    y.fill();
  }
  x.save();
  x.globalAlpha *= force;
  x.scale(q, q);
  x.fillStyle = x.createPattern(t, 'repeat');
  x.fillRect(0, 0, l / q, h / q);
  x.restore();
}

const LARGEUR_NATURELLE = 1013; // largeur du cadre de l'illustration sur la carte

// q : taille de calcul. Le style d'une photo est long à calculer : en réduit pendant la création, en entier à
// l'enregistrement
export function illustration(illus, C, l, h, rapide, q = 1) {
  if (!illus || !illus.photo) return peinture(null, C, l, h);
  l = Math.round(l * q);
  h = Math.round(h * q);
  const cle = [illus.style, illus.x, illus.y, illus.zoom, C.moyen, l, h].join();
  const vieux = illus.prete;
  if (vieux && (vieux.cle === cle || rapide)) {
    return vieux.cle === cle ? vieux.c : peinture({ image: vieux.c }, C, l, h);
  }
  const c = peinture(illus, C, l, h);
  if (vieux) vieux.c.width = 0;
  illus.prete = { cle, c };
  return c;
}

// photo dans un cadre l × h : elle le couvre ; x et y (0 à 1) : point de la photo à garder au centre
function placePhoto(illus, l, h) {
  const i = illus.photo;
  const w = i.naturalWidth || i.width;
  const v = i.naturalHeight || i.height;
  const k = Math.max(l / w, h / v) * (illus.zoom || 1);
  const borne = (taille, cadre, p) => Math.min(0, Math.max(cadre - taille, cadre / 2 - taille * p));
  return { k, w: w * k, h: v * k, x: borne(w * k, l, illus.x ?? 0.5), y: borne(v * k, h, illus.y ?? 0.5) };
}

// le dessin est noté aux cotes d'un cadre haut de h0 ; le texte peut avoir changé cette hauteur depuis.
// Sur une photo il la suit exactement ; seul, il rétrécit pour tenir en entier. Point du cadre = point noté ×
// k + (x, y)
export function pose(illus, h) {
  const l = LARGEUR_NATURELLE;
  const h0 = illus.h0 || 467;
  if (illus.photo) {
    const a = placePhoto(illus, l, h0);
    const b = placePhoto(illus, l, h);
    const k = b.k / a.k;
    return { k, x: b.x - a.x * k, y: b.y - a.y * k };
  }
  const k = Math.min(1, h / h0);
  return { k, x: (l - l * k) / 2, y: (h - h0 * k) / 2 };
}

export const encre = (C, nom) =>
  ({
    noir: mele(C.trait, '#000000', 0.3),
    fonce: mele(C.moyen, C.trait, 0.65),
    moyen: C.moyen,
    clair: C.clair,
    blanc: '#ffffff',
  })[nom] || C.trait;

export function dessin(x, illus, C, h) {
  if (!illus || !illus.traits || !illus.traits.length) return;
  const o = pose(illus, h);
  x.save();
  x.translate(o.x, o.y);
  x.scale(o.k, o.k);
  x.lineCap = x.lineJoin = 'round';
  for (const t of illus.traits) {
    x.strokeStyle = x.fillStyle = encre(C, t.c);
    x.lineWidth = t.e;
    const p = t.p;
    x.beginPath();
    x.moveTo(...p[0]);
    if (p.length === 1) x.lineTo(p[0][0] + 0.01, p[0][1]);
    for (let i = 1; i < p.length; i++) {
      const a = p[i];
      const b = p[i + 1];
      b ? x.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2) : x.lineTo(...a);
    }
    if (t.plein) {
      x.closePath();
      x.fill();
    }
    x.stroke();
  }
  x.restore();
}

export function peinture(illus, C, l, h, c = document.createElement('canvas')) {
  const q = l / LARGEUR_NATURELLE;
  c.width = l;
  c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  // « low » laisse un grain que les styles amplifient
  x.imageSmoothingQuality = illus && illus.vite ? 'low' : 'high';
  if (illus && illus.image) {
    const i = illus.image;
    const k = Math.max(l / i.width, h / i.height);
    x.drawImage(i, (l - i.width * k) / 2, (h - i.height * k) / 2, i.width * k, i.height * k);
    return c;
  }
  if (illus && illus.photo) {
    const o = placePhoto(illus, l, h);
    x.drawImage(illus.photo, o.x, o.y, o.w, o.h);
    if (illus.style === 'points') {
      enPoints(x, C, l, h, q);
    } else if (REGLAGES_STYLES[illus.style]) {
      enDessin(x, C, l, h, REGLAGES_STYLES[illus.style], q);
    } else {
      colore(x, C, l, h);
      trame(x, l, h, mele(C.moyen, C.trait, 0.6), 0.42, q);
    }
    return c;
  }
  x.fillStyle = mele(C.moyen, C.trait, 0.2);
  x.fillRect(0, 0, l, h);
  const g = x.createLinearGradient(0, 0, l * 0.5, 0);
  g.addColorStop(0, C.trait + '73');
  g.addColorStop(1, C.trait + '00');
  x.fillStyle = g;
  x.fillRect(0, 0, l, h);
  trame(x, l, h, mele(C.moyen, C.trait, 0.72), 0.6, q);
  return c;
}

// photo telle qu'elle est cadrée, en niveaux de gris (0 à 255), lumière déjà équilibrée : tous les styles
// partent de là
export function cadrage(illus, l, h) {
  const c = document.createElement('canvas');
  c.width = l;
  c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  const o = placePhoto(illus, l, h);
  x.imageSmoothingQuality = 'high';
  x.drawImage(illus.photo, o.x, o.y, o.w, o.h);
  const g = gris(x.getImageData(0, 0, l, h).data, l * h);
  c.width = 0;
  return g.map(v => v * 255);
}

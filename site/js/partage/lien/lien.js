// Cartes partagées par lien : toute la carte (textes, dessin, photo en niveaux de gris) tient dans l'adresse,
// après le #. Rien ne passe par un serveur.
//
// Un lien déjà envoyé doit rester lisible : ne rien changer dans ce dossier (ni les constantes, ni les contextes,
// ni AMORCE) sans passer à une VERSION de plus, en gardant la lecture de l'ancienne.

import { flux, modele, nombre } from './codeur.js';
import { codeDessin, STYLES_LIEN } from './dessin.js';
import { codePhoto } from './photo.js';
import { codeTextes } from './textes.js';

const VERSION = '1';
export const LARGEUR_PHOTO = 506; // largeur de la photo transmise

// ----- la carte : le même parcours sert à écrire et à lire -----
function parcourt(f, c, gris) {
  const m = modele(160);
  const t = codeTextes(f);
  const r = { illus: {} };
  const n = (v, d = 0) => nombre(f, m, d, v);
  r.num = Math.min(99, Math.max(1, n(c.num)));
  const fam = Math.min(7, n(c.famille === 'perso' ? 7 : c.famille, 40));
  r.famille = fam === 7 ? 'perso' : fam;
  if (fam === 7) {
    const q = parseInt((c.famCouleur || '#000000').slice(1), 16);
    let v = 0;
    for (let j = 23; j >= 0; j--) v = v * 2 + f.bit(16384, (q >> j) & 1);
    r.famCouleur = '#' + v.toString(16).padStart(6, '0');
  }
  r.famNom = fam === 7 ? t(c.famNom, 40) : '';
  r.nom = t(c.nom, 28);
  r.idee = t(c.idee, 110);
  const a = c.args || [];
  const na = Math.min(4, n(a.length, 40));
  r.args = [];
  for (let i = 0; i < na; i++) r.args.push(t(a[i], 520));
  const i = c.illus || {};
  r.illus.h0 = Math.min(900, Math.max(60, n(i.h0, 80)));
  r.illus.style = STYLES_LIEN[n(STYLES_LIEN.indexOf(i.style), 40)] ?? 'dessin';
  r.illus.traits = codeDessin(f, i.traits);
  if (f.code(m, 159, gris ? 1 : 0)) {
    // budget : le lien entier doit rester sous 4 000 caractères, pour tenir dans un message Telegram (4 096 au plus)
    const fin = /^(|leger)$/.test(i.style) ? 2200 : 1600;
    const h = Math.round((r.illus.h0 * LARGEUR_PHOTO) / 1013);
    r.illus.gris = codePhoto(f, LARGEUR_PHOTO, h, gris, Math.max(700, Math.min(fin, 2880 - f.passes())));
    r.illus.l = LARGEUR_PHOTO;
    r.illus.h = h;
  }
  return r;
}

// ----- octets ↔ lettres et chiffres seulement : aucune messagerie ne coupe ni ne met en forme ce lien -----
const ALPHA = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const LOG = Math.log2(62);

function lettres(o) {
  let s = '';
  for (let i = 0; i < o.length; i += 32) {
    const b = o.slice(i, i + 32);
    let v = 0n;
    let q = '';
    for (const x of b) v = v * 256n + BigInt(x);
    for (let k = Math.ceil((b.length * 8) / LOG); k > 0; k--) {
      q = ALPHA[Number(v % 62n)] + q;
      v /= 62n;
    }
    s += q;
  }
  return s;
}

function octets(s) {
  const o = [];
  for (let i = 0; i < s.length; i += 43) {
    const b = s.slice(i, i + 43);
    const n = Math.floor((b.length * LOG) / 8);
    const q = [];
    let v = 0n;
    for (const x of b) v = v * 62n + BigInt(ALPHA.indexOf(x));
    for (let k = 0; k < n; k++) {
      q.unshift(Number(v & 255n));
      v >>= 8n;
    }
    o.push(...q);
  }
  return o;
}

const empreinte = (o, h = 2166136261) => {
  for (const x of o) h = Math.imul(h ^ x, 16777619);
  return h >>> 0;
};

// c : carte aux cotes de son cadre (illus.h0) ; gris : sa photo déjà cadrée, LARGEUR_PHOTO de large, une
// valeur de 0 à 255 par pixel
export function ecrit(c, gris) {
  const f = flux();
  parcourt(f, c, gris);
  const o = f.fin();
  const e = empreinte(o);
  return '#c' + VERSION + lettres([...o, e & 255, (e >> 8) & 255, (e >> 16) & 255]);
}

export const trouve = s => (/#c(\d[0-9A-Za-z]{12,})/.exec(s) || [])[1];

// erreur « version » si le lien vient d'une app plus récente, « abime » s'il est incomplet
export function lit(s) {
  if (s[0] !== VERSION) throw new Error('version');
  const o = octets(s.slice(1));
  const e = empreinte(o.slice(0, -3));
  if (o.length < 4 || [0, 8, 16].some((d, i) => o[o.length - 3 + i] !== ((e >> d) & 255))) {
    throw new Error('abime');
  }
  return {
    ...parcourt(flux(o.slice(0, -3)), {}),
    id: 'l' + e.toString(36) + empreinte(o, 5381).toString(36),
  };
}

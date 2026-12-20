// Sauvegarde : un fichier avec de quoi redessiner les cartes, pas les images finies, pour rester léger.

import { respire } from '../noyau/dom.js';
import { gardeReglages, reglages, valideReglages } from '../noyau/reglages.js';
import { cartesJouees, gardeCollection } from '../jeu/collection.js';
import { NB_JEU } from '../jeu/familles.js';
import { completeCalques, COULEURS_LIBRES, ENCRES, HAUTEUR_CADRE, STYLES } from '../perso/atelier.js';
import { base } from '../perso/base.js';
import { chargeMesCartes, redessine } from '../perso/mes-cartes.js';
import * as CartePerso from '../perso/modele.js';

const enTexte = b =>
  new Promise((ok, non) => {
    const l = new FileReader();
    l.onload = () => ok(l.result);
    l.onerror = () => non(l.error);
    l.readAsDataURL(b);
  });

export async function creeSauvegarde() {
  const cartes = [];
  for (const { image, masque, mini, ...c } of await base.liste()) {
    cartes.push({ ...c, illus: { ...c.illus, photo: c.illus.photo ? await enTexte(c.illus.photo) : null } });
  }
  const d = { app: 'la-famille-insoumise', version: 1, jouees: [...cartesJouees], reglages, cartes };
  return new File([JSON.stringify(d)], `7-familles-insoumises-${new Date().toLocaleDateString('sv')}.json`, {
    type: 'application/json',
  });
}

// ne garde du fichier que ce qu'une carte peut contenir, aux mêmes limites que le formulaire
async function nettoieCarte(c) {
  if (!/^[cl][\w-]{1,40}$/.test(c?.id)) return null;
  const txt = (s, n) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, n) : '');
  const nb = (v, a, b, d) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
  const i = completeCalques({ ...c.illus });
  const famille = Number.isInteger(c.famille) && c.famille >= 0 && c.famille < 7 ? c.famille : 'perso';
  const photo = /^data:image\/(jpeg|png);base64,/.test(i.photo) ? await (await fetch(i.photo)).blob() : null;
  const traits = (Array.isArray(i.traits) ? i.traits : [])
    .slice(0, 5000)
    .map(t => ({
      c: ENCRES.some(e => e[0] === t?.c) ? t.c : 'noir',
      e: nb(t?.e, 1, 200, 13),
      ...(t?.plein ? { plein: 1 } : {}),
      p: (Array.isArray(t?.p) ? t.p : [])
        .slice(0, 20000)
        .filter(q => Number.isFinite(q?.[0]) && Number.isFinite(q[1]))
        .map(q => [q[0], q[1]]),
    }))
    .filter(t => t.p.length);
  return {
    id: c.id,
    cree: nb(c.cree, 1, Date.now(), Date.now()),
    maj: nb(c.maj, 0, Date.now(), 0),
    nom: txt(c.nom, 28) || 'Sans nom',
    num: Math.round(nb(c.num, 1, 99, 1)),
    famille,
    famNom: txt(c.famNom, 40) || (famille === 'perso' ? 'Ma famille' : ''),
    famCouleur: /^#[0-9a-f]{6}$/i.test(c.famCouleur) ? c.famCouleur : COULEURS_LIBRES[0],
    idee: txt(c.idee, 110),
    args: (Array.isArray(c.args) ? c.args : [])
      .map(a => txt(a, 520))
      .filter(Boolean)
      .slice(0, 4),
    illus: {
      mode: i.mode === 'photo' ? 'photo' : 'dessin',
      traits,
      h0: nb(i.h0, 60, 900, HAUTEUR_CADRE),
      photo,
      x: nb(i.x, 0, 1, 0.5),
      y: nb(i.y, 0, 1, 0.5),
      zoom: nb(i.zoom, 1, 4, 1),
      style: STYLES.some(s => s[0] === i.style) ? i.style : 'dessin',
    },
  };
}

// ajoute sans rien effacer ; une carte déjà là n'est remplacée que si celle du fichier est plus récente.
// Renvoie le nombre de cartes et de cartes jouées ajoutées, de cartes illisibles, et celles qui n'ont pas pu
// être écrites
export async function restaure(f, avance) {
  const d = JSON.parse(await f.text());
  if (d?.app !== 'la-famille-insoumise' || !Array.isArray(d.cartes)) throw new Error('format');
  if (d.version > 1) throw new Error('version');
  const ici = new Map((await base.liste()).map(c => [c.id, c.maj]));
  const jouees = restaureJouees(d);
  const lues = await Promise.all(d.cartes.map(c => nettoieCarte(c).catch(() => null)));
  let faites = 0;
  let illisibles = lues.filter(c => !c).length;
  const cartes = lues.filter(c => c && !(ici.get(c.id) >= c.maj));
  let manquent = cartes.length;
  try {
    if (cartes.length) await CartePerso.charge();
    for (const [k, c] of cartes.entries()) {
      avance(k + 1, cartes.length);
      await respire();
      const prete = await redessine(c).catch(() => null);
      // garde sa date, sinon une vieille sauvegarde passerait pour plus récente
      if (prete) await base.ecrit({ ...prete, maj: c.maj || prete.maj });
      if (prete) faites++;
      else illisibles++;
      manquent--;
    }
  } catch (e) {
    console.error(e); // polices ou mémoire : les cartes déjà écrites restent
  }
  await chargeMesCartes();
  return { cartes: faites, jouees, illisibles, manquent };
}

function restaureJouees(d) {
  const avant = cartesJouees.size;
  for (const k of Array.isArray(d.jouees) ? d.jouees : []) {
    if (typeof k === 'string' || (Number.isInteger(k) && k >= 0 && k < NB_JEU)) cartesJouees.add(k);
  }
  gardeCollection();
  // pencher le téléphone : à autoriser sur chaque appareil
  Object.assign(reglages, valideReglages(d.reglages), { gyro: reglages.gyro });
  gardeReglages();
  return cartesJouees.size - avant;
}

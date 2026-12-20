// Images des cartes envoyées à la carte graphique, chargées à la demande : la carte affichée et ses voisines.

import { CARTES } from '../donnees/cartes.js';
import { chargeImage, deuxChiffres } from '../noyau/outils.js';
import { texturesVisibles } from '../jeu/navigation.js';
import { gl, uniformes } from './webgl.js';
import { base } from '../perso/base.js';

const ATTENTE = 20000; // au-delà, on dit que l'image n'a pas pu se charger
const GARDEES = 10; // cartes gardées prêtes ; chacune prend environ 20 Mo de mémoire

const chargements = new Map(); // carte → promesse de ses textures, la dernière utilisée à la fin
export const texturesPretes = new Map(); // carte → { face, masque }, utilisables sans attendre
let tailleConnue = false; // le shader a besoin de la taille d'une carte, la même pour toutes
const webgl2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;

function creeTexture(image, reductions) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  if (reductions && webgl2) {
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  } else {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  }
  return texture;
}

// l'image d'une carte et son masque : des fichiers pour celles du jeu, IndexedDB pour les cartes perso
export async function imagesDe(carte) {
  if (!carte.id) {
    const fichier = `cards/${deuxChiffres(carte.page)}`;
    return Promise.all([chargeImage(`${fichier}.jpg`, ATTENTE), chargeImage(`${fichier}-mask.png`, ATTENTE)]);
  }
  const { image, masque } = await base.lit(carte.id);
  const adresses = [image, masque].map(b => URL.createObjectURL(b));
  try {
    return await Promise.all(adresses.map(a => chargeImage(a)));
  } finally {
    adresses.forEach(URL.revokeObjectURL);
  }
}

async function chargeTextures(carte) {
  const [image, imageMasque] = await imagesDe(carte);
  gl.activeTexture(gl.TEXTURE0);
  const textures = { face: creeTexture(image, true), masque: creeTexture(imageMasque, false) };
  if (!tailleConnue) {
    tailleConnue = true;
    gl.uniform2f(uniformes.uTexel, 1 / image.width, 1 / image.height);
    gl.uniform1f(uniformes.uAspect, image.height / image.width);
  }
  texturesPretes.set(carte, textures);
  return textures;
}

export function chargeCarte(i) {
  const carte = CARTES[i];
  const chargement =
    chargements.get(carte) ||
    chargeTextures(carte).catch(e => {
      chargements.delete(carte); // on réessaiera
      throw e;
    });
  chargements.delete(carte);
  chargements.set(carte, chargement);
  // rend la mémoire des plus anciennes
  for (const c of [...chargements.keys()].slice(0, -GARDEES)) {
    if (texturesPretes.has(c) && texturesPretes.get(c) !== texturesVisibles) oublieTextures(c);
  }
  return chargement;
}

// rend la mémoire d'une carte : trop ancienne, supprimée ou modifiée
export function oublieTextures(carte) {
  chargements.get(carte)?.then(
    textures => {
      chargements.delete(carte);
      texturesPretes.delete(carte);
      if (textures === texturesVisibles) return;
      gl.deleteTexture(textures.face);
      gl.deleteTexture(textures.masque);
    },
    () => {},
  );
}

export let textureDos = null;

function chargeDos() {
  chargeImage('back.jpg', ATTENTE).then(
    image => {
      gl.activeTexture(gl.TEXTURE0);
      textureDos = creeTexture(image, true);
    },
    () => setTimeout(chargeDos, 5000),
  );
}

chargeDos();

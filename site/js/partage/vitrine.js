// La carte mise en scène, pour l'envoyer en image ou en GIF :
// le même shader que la grande carte, dans un second canvas caché, sur le fond de l'app.

import { EFFETS } from '../rendu/effets.js';
import { creeProgramme } from '../rendu/programme.js';
import { rectangleArrondi } from '../perso/modele/carte.js';

// la carte est centrée dans un cadre de 1,235 fois la largeur, la mention occupe le reste
const CADRE = 1.235;
export const hauteurImage = l => Math.round(l * 1.34);

// la vraie, même depuis un site d'essai : c'est par là que les gens découvrent l'app
const ADRESSE = 'lfi.umebrunet.fr';

// Obligatoire : l'image ne doit pas passer pour un visuel officiel, chacun écrit ce qu'il veut sur sa carte.
const MENTION = {
  perso: [
    'Carte personnelle, non officielle.',
    'Ni produite ni validée par La France insoumise ou la campagne Mélenchon 2027.',
  ],
  jeu: [
    'Carte du jeu des 7 familles © La France insoumise.',
    'Image faite avec une adaptation bénévole et non officielle.',
  ],
};

const SOMMETS_VITRINE = /* glsl */ `
attribute vec4 aPos;
attribute vec2 aUv;
varying vec2 vUv;
void main() {
  vUv = aUv;
  gl_Position = aPos;
}`;

// envoie les deux images de la carte au shader
function prepareTextures(gl, u, face, masque, webgl2) {
  [face, masque].forEach((image, k) => {
    gl.activeTexture(gl.TEXTURE0 + k);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const reductions = k === 0 && webgl2;
    if (reductions) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, reductions ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  });
  gl.uniform2f(u.uTexel, 1 / face.width, 1 / face.height);
  gl.uniform1f(u.uAspect, face.height / face.width);
}

// le fond de l'app, l'ombre de la carte et les mentions, dessinés une fois pour toutes
function dessineFond(x, l, h, carte, perso) {
  const halo = (y, rx, ry, couleurs) => {
    x.save();
    x.translate(l / 2, y * h);
    x.scale(rx * l, ry * h);
    const degrade = x.createRadialGradient(0, 0, 0, 0, 0, 1);
    couleurs.forEach(([p, couleur]) => degrade.addColorStop(p, couleur));
    x.fillStyle = degrade;
    x.fillRect(-9, -9, 18, 18);
    x.restore();
  };
  x.fillStyle = '#0c0414';
  x.fillRect(0, 0, l, h);
  halo(1.08, 1.3, 0.5, [
    [0, 'rgba(209,39,28,.8)'],
    [0.5, 'rgba(209,39,28,.3)'],
    [1, 'rgba(209,39,28,0)'],
  ]);
  halo(-0.08, 1.3, 0.66, [
    [0, '#4C0297'],
    [0.45, 'rgba(76,2,151,.5)'],
    [1, 'rgba(76,2,151,0)'],
  ]);

  x.save();
  x.shadowColor = 'rgba(10,2,18,.6)';
  x.shadowBlur = carte.h * 0.05;
  x.shadowOffsetY = carte.h * 0.022;
  // la forme reste hors du cadre : seule son ombre se voit
  x.shadowOffsetX = 2 * l;
  x.translate(-2 * l, 0);
  x.fillStyle = '#000';
  rectangleArrondi(
    x,
    (l - carte.l) / 2,
    (l * CADRE - carte.h) / 2,
    (l + carte.l) / 2,
    (l * CADRE + carte.h) / 2,
    carte.l * 0.05,
  );
  x.fill();
  x.restore();

  x.textAlign = 'center';
  x.fillStyle = 'rgba(255,255,255,.82)';
  x.font = `${l * 0.0255}px perso-texte, sans-serif`;
  x.fillText(ADRESSE, l / 2, l * 1.238);
  x.fillStyle = 'rgba(255,255,255,.62)';
  x.font = `${l * 0.0225}px perso-texte, sans-serif`;
  MENTION[perso ? 'perso' : 'jeu'].forEach((ligne, k) => {
    x.fillText(ligne, l / 2, l * (1.278 + k * 0.029), l * 0.92);
  });
}

// vue : { face, masque (images), or (1 : doré, 0 : arc-en-ciel), perso } ; l : largeur en pixels
// fois : rendu plus grand puis réduit, pour lisser le texte et les reflets
export function creeScene({ face, masque, or, perso }, l, fois = 2) {
  const h = hauteurImage(l);
  const cadre = l * CADRE;
  const carte = { h: cadre * 0.88, l: (cadre * 0.88 * face.width) / face.height };
  const oeil = carte.h * 2.6; // distance de l'œil, comme dans l'app

  const nouvelleToile = k => {
    const toile = document.createElement('canvas');
    toile.width = l * k;
    toile.height = h * k;
    return toile;
  };
  const toile = nouvelleToile(fois);
  const fin = nouvelleToile(1);
  const x = fin.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high';

  const options = { antialias: false, preserveDrawingBuffer: true };
  const webgl2 = toile.getContext('webgl2', options);
  const gl = webgl2 || toile.getContext('webgl', options);
  const { programme, u } = creeProgramme(gl, SOMMETS_VITRINE);
  prepareTextures(gl, u, face, masque, !!webgl2);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  for (const [nom, taille, decalage] of [
    ['aPos', 4, 0],
    ['aUv', 2, 16],
  ]) {
    const a = gl.getAttribLocation(programme, nom);
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, taille, gl.FLOAT, false, 24, decalage);
  }
  gl.uniform1f(u.uLarg, carte.l * fois);
  gl.uniform1f(u.uRare, or);
  gl.uniform1f(u.uRareB, or);
  gl.uniform1f(u.uBack, 0);
  gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);

  dessineFond(x, l, h, carte, perso);
  const fond = nouvelleToile(1);
  fond.getContext('2d').drawImage(fin, 0, 0);

  // les quatre coins de la carte inclinée, vus en perspective
  function sommets(px, py, angle) {
    const ry = (px * angle * Math.PI) / 180;
    const rx = (-py * angle * 0.8 * Math.PI) / 180;
    const coins = [
      [-1, 1],
      [1, 1],
      [-1, -1],
      [1, -1],
    ];
    return coins.flatMap(([a, b]) => {
      // y vers le bas, z vers l'œil, comme en CSS : d'abord rotateX, puis rotateY
      const x0 = (a * carte.l) / 2;
      const y0 = (b * carte.h) / 2;
      const y1 = y0 * Math.cos(rx);
      const z1 = y0 * Math.sin(rx);
      const x2 = x0 * Math.cos(ry) + z1 * Math.sin(ry);
      const z2 = -x0 * Math.sin(ry) + z1 * Math.cos(ry);
      const w = 1 - z2 / oeil;
      return [(x2 * 2) / l, (-y1 * 2) / h + (1 - cadre / h) * w, 0, w, (a + 1) / 2, (b + 1) / 2];
    });
  }

  return {
    x,
    // px, py : inclinaison (-1 à 1), comme au doigt ; temps : scintillement ; eclat : avancée du reflet, ou -1
    pose(px, py, temps, eclat, angle) {
      if (gl.isContextLost()) throw new Error('affichage 3D perdu'); // sinon l'image serait vide
      const { lumiere } = EFFETS;
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sommets(px, py, angle)), gl.DYNAMIC_DRAW);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.uPtr, 0.5 - px * 0.75 * lumiere, 0.5 - py * 0.75 * lumiere);
      gl.uniform2f(u.uTilt, px * lumiere, py * lumiere);
      gl.uniform1f(u.uTime, temps);
      gl.uniform1f(u.uEclat, eclat);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      x.drawImage(fond, 0, 0);
      x.drawImage(toile, 0, 0, l, h);
      return fin;
    },
    ferme() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      toile.width = fond.width = fin.width = 0;
    },
  };
}

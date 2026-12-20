// Compile le shader de la carte (rendu/shaders.js), pour l'écran principal comme pour les images à partager.

import { EFFETS } from './effets.js';
import { FRAGMENT } from './shaders.js';

// prettier-ignore
const UNIFORMES = [
  'uTex', 'uMask', 'uTexel', 'uAspect', 'uLarg', // images
  'uPtr', 'uTilt', 'uTime', // lumière, inclinaison, temps
  'uOn', 'uGlare', 'uMode', 'uBr', 'uDust', 'uBrAng', // effets
  'uBack', 'uRare', 'uRareB', 'uEclat', // dos, doré ou arc-en-ciel, reflet qui passe
];

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
  return shader;
}

// renvoie le programme et l'adresse de ses variables, les effets fixes déjà réglés
export function creeProgramme(gl, sommets) {
  const programme = gl.createProgram();
  gl.attachShader(programme, compile(gl, gl.VERTEX_SHADER, sommets));
  gl.attachShader(programme, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(programme);
  if (!gl.getProgramParameter(programme, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(programme));
  gl.useProgram(programme);

  const u = Object.fromEntries(UNIFORMES.map(nom => [nom, gl.getUniformLocation(programme, nom)]));
  gl.uniform1i(u.uTex, 0);
  gl.uniform1i(u.uMask, 1);
  gl.uniform4f(u.uOn, 1, 1, 1, 1); // holo de l'illustration, fond et pastille, paillettes, relief de l'encre
  gl.uniform1f(u.uGlare, 1);
  gl.uniform1f(u.uMode, 3); // fond « cosmos + brossé »
  gl.uniform4f(u.uBr, EFFETS.finesse, EFFETS.stries, EFFETS.nettete, EFFETS.vitesse);
  gl.uniform1f(u.uBrAng, (EFFETS.angleStries * Math.PI) / 180);
  gl.uniform1f(u.uDust, EFFETS.paillettes);
  return { programme, u };
}

// Les textes dans le lien : chaque lettre est devinée d'après les précédentes, en partant d'un peu de français.

import { apprend, modele } from './codeur.js';

const AMORCE =
  'Pense que voter ne change rien. Pense que les politiques sont tous les mêmes. Trouve qu’il y a trop d’impôts, trop d’aides et pas assez de travail. Ne croit plus à rien, n’a pas le temps, préfère regarder la télé. ' +
  'Alors pourquoi est-ce que les plus riches, eux, votent toujours ? C’est justement parce que tu ne votes pas que les choses ne changent pas. Tu as raison d’être en colère, mais la colère toute seule ne suffit pas : il faut aussi une majorité pour faire passer des lois. ' +
  'Les congés payés, la sécurité sociale, la retraite, les 35 heures : tout ce que nous avons, nous l’avons gagné ensemble. Dans notre programme, il y a des mesures chiffrées pour augmenter les salaires, baisser le prix de l’énergie et des loyers, et mieux partager les richesses. ' +
  'Le problème, ce n’est pas ton voisin, c’est celui qui gagne des millions pendant que l’hôpital et l’école manquent de moyens. Est-ce que tu connais quelqu’un qui a refusé une augmentation ? On peut en parler quand tu veux, avec des exemples et sans se fâcher. ' +
  'Et si on regardait les chiffres ? En France, il y a plus de neuf millions de personnes qui vivent sous le seuil de pauvreté. Je te propose de venir avec moi dimanche au bureau de vote, et après on mange à la maison. Le Neveu, La Cousine, Le Parrain, La Belle-Mère. Famille des gens pressés. ';

const RARES = '’“”…œŒ–—€'; // hors du premier jeu de 256 caractères, mais courants

export function codeTextes(f) {
  const N = 4;
  const M = Array.from({ length: N }, () => modele(65536));
  const POIDS = Array.from({ length: 40 }, (_, n) => (n ? (n + 1) * (n + 1) : 1));
  const ou = [0, 0, 0, 0];
  let a = 32;
  let b = 32;
  let c = 32;
  let mot = 0;
  const lettre = (x, amorce) => {
    const h = [a, a + b * 256, a + b * 256 + c * 65536, mot];
    let g = 1;
    while (g < 256) {
      let s = 0;
      let t = 0;
      for (let k = 0; k < N; k++) {
        const i = (ou[k] = k
          ? Math.imul(Math.imul(h[k], 2654435761) + g, 2654435761) >>> 16
          : h[0] * 256 + g);
        const w = POIDS[M[k].n[i]] * (k + 1);
        s += M[k].p[i] * w;
        t += w;
      }
      let y = (x >> (7 - (31 - Math.clz32(g)))) & 1;
      if (!amorce) y = f.bit(Math.min(32700, Math.max(68, Math.floor(s / t))), y);
      for (let k = 0; k < N; k++) apprend(M[k], ou[k], y);
      g = g * 2 + y;
    }
    g -= 256;
    mot = g === 32 || g === 39 || g === 0 || g === 128 ? 0 : Math.imul(mot + g + 1, 2654435761) >>> 8;
    c = b;
    b = a;
    a = g;
    return g;
  };
  const range = q => {
    const r = RARES.indexOf(String.fromCharCode(q));
    return r >= 0 ? 128 + r : q < 256 && q > 31 && !(q > 127 && q < 160) ? q : 27;
  };
  for (const q of AMORCE) lettre(range(q.charCodeAt(0)), true);
  return (s = '', max) => {
    s = s.replace(/\s+/g, ' ').trim().slice(0, max);
    let r = '';
    for (let i = 0; i <= max; i++) {
      const q = i < s.length ? s.charCodeAt(i) : 0;
      const x = lettre(q ? range(q) : 0);
      if (!x) break;
      if (x === 27) {
        let v = 0;
        for (let j = 15; j >= 0; j--) v = v * 2 + f.bit(16384, (q >> j) & 1);
        r += String.fromCharCode(v);
      } else {
        r += x > 127 && x < 160 ? RARES[x - 128] || '' : String.fromCharCode(x);
      }
    }
    return r.slice(0, max);
  };
}

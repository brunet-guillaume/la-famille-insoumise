// Le dessin dans le lien : les points de chaque trait, notés par rapport au précédent.

import { modele, nombre, signe } from './codeur.js';

const ENCRES_LIEN = ['noir', 'fonce', 'moyen', 'clair', 'blanc'];
export const STYLES_LIEN = ['', 'leger', 'dessin', 'encre', 'points'];

// garde les points utiles : ceux qu'on retire étaient à moins d'un pixel du tracé
function allege(p) {
  const r = [p[0]];
  let d = 0;
  for (let i = 2; i < p.length; i++) {
    const A = p[d];
    const B = p[i];
    const l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
    let loin = l > 34;
    for (let k = d + 1; k < i && !loin; k++) {
      loin = Math.abs((B[0] - A[0]) * (p[k][1] - A[1]) - (B[1] - A[1]) * (p[k][0] - A[0])) / l > 1;
    }
    if (loin) {
      d = i - 1;
      r.push(p[d]);
    }
  }
  if (p.length > 1) r.push(p[p.length - 1]);
  return r;
}

export function codeDessin(f, traits = []) {
  const m = modele(8 * 40);
  const n = Math.min(600, nombre(f, m, 0, traits.length));
  const r = [];
  let total = 0;
  for (let i = 0; i < n; i++) {
    const t = traits[i] || { c: 'noir', e: 13, p: [] };
    const p = f.lire ? [] : allege(t.p).map(q => q.map(v => Math.round(v / 2)));
    const o = {};
    const c = nombre(f, m, 40, Math.max(0, ENCRES_LIEN.indexOf(t.c)));
    const e = nombre(f, m, 80, Math.round(t.e));
    if (f.code(m, 39, t.plein ? 1 : 0)) o.plein = 1;
    const l = Math.min(4000, nombre(f, m, 120, p.length));
    const q = [];
    let x = 0;
    let y = 0;
    let dx = 0;
    let dy = 0;
    total += l;
    if (total > 30000) throw new Error('dessin trop long');
    for (let k = 0; k < l; k++) {
      const b = p[k] || [0, 0];
      if (!k) {
        x = signe(f, m, 160, b[0]);
        y = signe(f, m, 160, b[1]);
      } else {
        const px = Math.round(dx * 0.8);
        const py = Math.round(dy * 0.8);
        dx = signe(f, m, 200, b[0] - x - px) + px;
        dy = signe(f, m, 240, b[1] - y - py) + py;
        x += dx;
        y += dy;
      }
      q.push([x * 2, y * 2]);
    }
    if (q.length) r.push({ c: ENCRES_LIEN[c] || 'noir', e: e || 1, p: q, ...o });
  }
  return r;
}

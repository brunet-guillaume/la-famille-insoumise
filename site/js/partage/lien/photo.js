// La photo dans le lien, en niveaux de gris : ondelettes 9/7, puis plans de bits du plus fort au plus faible.
// On s'arrête au budget : le début suffit toujours à faire une image.

import { modele, nombre } from './codeur.js';

const ETAGES = [-1.586134342, -0.05298011854, 0.8829110762, 0.4435068522];
const ECHELLE = 1.149604398;
const NIVEAUX = 5;
const BLOC = 8;

const tailles = (l, h) => {
  const t = [[l, h]];
  for (let i = 0; i < NIVEAUX; i++) t.push([(t[i][0] + 1) >> 1, (t[i][1] + 1) >> 1]);
  return t;
};

function ondelettes(v, l, h, inverse) {
  const T = tailles(l, h);
  const t = new Float64Array(Math.max(l, h));
  const ligne = (n, pas, d) => {
    if (n < 2) return;
    const m = (n + 1) >> 1;
    const leve = (a, o) => {
      for (let i = o; i < n; i += 2) t[i] += a * ((i ? t[i - 1] : t[1]) + (i < n - 1 ? t[i + 1] : t[n - 2]));
    };
    const place = i => d + (i & 1 ? m + (i >> 1) : i >> 1) * pas;
    if (inverse) {
      for (let i = 0; i < n; i++) t[i] = i & 1 ? v[place(i)] * ECHELLE : v[place(i)] / ECHELLE;
      leve(-ETAGES[3], 0);
      leve(-ETAGES[2], 1);
      leve(-ETAGES[1], 0);
      leve(-ETAGES[0], 1);
      for (let i = 0; i < n; i++) v[d + i * pas] = t[i];
    } else {
      for (let i = 0; i < n; i++) t[i] = v[d + i * pas];
      leve(ETAGES[0], 1);
      leve(ETAGES[1], 0);
      leve(ETAGES[2], 1);
      leve(ETAGES[3], 0);
      for (let i = 0; i < n; i++) v[place(i)] = i & 1 ? t[i] / ECHELLE : t[i] * ECHELLE;
    }
  };
  for (let q = 0; q < NIVEAUX; q++) {
    const [w, g] = T[inverse ? NIVEAUX - 1 - q : q];
    const X = () => {
      for (let y = 0; y < g; y++) ligne(w, 1, y * l);
    };
    const Y = () => {
      for (let x = 0; x < w; x++) ligne(g, l, x);
    };
    if (inverse) {
      Y();
      X();
    } else {
      X();
      Y();
    }
  }
}

export function codePhoto(f, l, h, gris, budget) {
  const n = l * h;
  const m = modele(80);
  const v = new Float64Array(n);
  const M = new Int32Array(n);
  const neg = new Uint8Array(n);
  const vu = new Uint8Array(n);
  const bas = new Uint8Array(n);
  let moy = 0;
  let haut = 0;
  if (gris) {
    for (let i = 0; i < n; i++) moy += gris[i] / n;
    moy = Math.round(moy);
    for (let i = 0; i < n; i++) v[i] = gris[i] - moy;
    ondelettes(v, l, h);
    for (let i = 0; i < n; i++) {
      M[i] = Math.abs(v[i]);
      neg[i] = v[i] < 0 ? 1 : 0;
      haut = Math.max(haut, M[i]);
    }
    haut = haut ? Math.floor(Math.log2(haut)) : 0;
  }
  moy = Math.min(255, nombre(f, m, 0, moy));
  haut = Math.min(14, nombre(f, m, 40, haut));
  budget = nombre(f, m, 0, budget);
  // bandes, de la plus grossière à la plus fine ; m : la même zone, un niveau au-dessus
  const T = tailles(l, h);
  const B = [{ x: 0, y: 0, w: T[NIVEAUX][0], h: T[NIVEAUX][1], n: NIVEAUX }];
  for (let i = NIVEAUX - 1; i >= 0; i--) {
    const [W, H] = T[i];
    const [w, g] = T[i + 1];
    for (const [x, y, a, b] of [
      [w, 0, W - w, g],
      [0, g, w, H - g],
      [w, g, W - w, H - g],
    ]) {
      B.push({ x, y, w: a, h: b, n: i, m: B.length > 3 ? B[B.length - 3] : null });
    }
  }
  for (const b of B) {
    b.bw = Math.ceil(b.w / BLOC);
    b.bh = Math.ceil(b.h / BLOC);
    b.plein = new Uint8Array(b.bw * b.bh);
  }
  const mBloc = modele(12);
  const mVu = modele(90);
  const mSuite = modele(3);
  const fin = f.passes() + budget;
  plans: for (let p = haut; p >= 0; p--) {
    for (const b of B) {
      const s = 2 ** p;
      const e = b.m;
      const fine = b.n < 2 ? 1 : 0;
      for (let by = 0; by < b.bh; by++) {
        for (let bx = 0; bx < b.bw; bx++) {
          if (f.passes() >= fin) break plans;
          const k = by * b.bw + bx;
          const x0 = bx * BLOC;
          const y0 = by * BLOC;
          const x1 = Math.min(b.w, x0 + BLOC);
          const y1 = Math.min(b.h, y0 + BLOC);
          if (!b.plein[k]) {
            // bloc encore vide : un seul bit s'il le reste
            const pres =
              (bx && b.plein[k - 1]) +
              (by && b.plein[k - b.bw]) +
              (bx < b.bw - 1 && b.plein[k + 1]) +
              (by < b.bh - 1 && b.plein[k + b.bw]);
            const mere = e ? e.plein[Math.min(e.bh - 1, by >> 1) * e.bw + Math.min(e.bw - 1, bx >> 1)] : 1;
            let u = 0;
            if (gris) {
              bloc: for (let y = y0; y < y1; y++) {
                for (let x = x0; x < x1; x++) {
                  if (M[(b.y + y) * l + b.x + x] >= s) {
                    u = 1;
                    break bloc;
                  }
                }
              }
            }
            if (!f.code(mBloc, Math.min(pres, 2) * 2 + mere + fine * 6, u)) continue;
            b.plein[k] = 1;
          }
          for (let y = y0; y < y1; y++) {
            for (let x = x0; x < x1; x++) {
              const i = (b.y + y) * l + b.x + x;
              if (vu[i]) {
                if (f.code(mSuite, Math.min(2, vu[i] - 1), M[i] & s ? 1 : 0) && f.lire) M[i] |= s;
                if (vu[i] < 3) vu[i]++;
                bas[i] = p;
                continue;
              }
              const g = x > 0;
              const d = x < b.w - 1;
              const a = y > 0;
              const c = y < b.h - 1;
              const z = j => (vu[j] ? 1 : 0);
              const droit = (g && z(i - 1)) + (d && z(i + 1)) + (a && z(i - l)) + (c && z(i + l));
              const biais =
                (a && g && z(i - l - 1)) +
                (a && d && z(i - l + 1)) +
                (c && g && z(i + l - 1)) +
                (c && d && z(i + l + 1));
              const mere = e ? z((e.y + Math.min(e.h - 1, y >> 1)) * l + e.x + Math.min(e.w - 1, x >> 1)) : 2;
              if (f.code(mVu, (droit * 3 + Math.min(2, biais)) * 3 + mere + fine * 45, M[i] >= s ? 1 : 0)) {
                vu[i] = 1;
                bas[i] = p;
                if (f.lire) M[i] = s;
                neg[i] = f.bit(16384, neg[i]);
              }
            }
          }
        }
      }
    }
  }
  if (!f.lire) return null;
  for (let i = 0; i < n; i++) v[i] = M[i] ? (M[i] + 0.42 * 2 ** bas[i]) * (neg[i] ? -1 : 1) : 0;
  ondelettes(v, l, h, true);
  const r = new Uint8ClampedArray(n);
  for (let i = 0; i < n; i++) r[i] = v[i] + moy;
  return r;
}

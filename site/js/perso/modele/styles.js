// Les styles d'une photo, recolorés par la famille : léger, dessin, encre, gros points.

import { mele, rvb } from './couleurs.js';

// photo → dégradé de la couleur de la famille, du trait presque noir au papier clair
export function colore(x, C, l, h) {
  const im = x.getImageData(0, 0, l, h);
  const d = im.data;
  const hist = new Uint32Array(256);
  const n = l * h;
  for (let i = 0; i < d.length; i += 4) hist[(d[i] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8)]++;
  let lo = 0;
  let hi = 255;
  let s = 0;
  while (lo < 254 && (s += hist[lo]) < n * 0.01) lo++;
  s = 0;
  while (hi > lo + 1 && (s += hist[hi]) < n * 0.01) hi--;
  const pas = [
    [0, C.trait],
    [0.26, mele(C.moyen, C.trait, 0.55)],
    [0.5, C.moyen],
    [0.78, C.clair],
    [1, mele(C.clair, '#ffffff', 0.6)],
  ].map(([p, c]) => [p, rvb(c)]);
  const table = new Uint8Array(768);
  for (let v = 0; v < 256; v++) {
    const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
    let k = 1;
    while (pas[k][0] < t) k++;
    const [p0, a] = pas[k - 1];
    const [p1, b] = pas[k];
    const q = (t - p0) / (p1 - p0);
    for (let j = 0; j < 3; j++) table[v * 3 + j] = a[j] + (b[j] - a[j]) * q;
  }
  for (let i = 0; i < d.length; i += 4) {
    const v = d[i] * 3;
    d[i] = table[v];
    d[i + 1] = table[v + 1];
    d[i + 2] = table[v + 2];
    d[i + 3] = 255;
  }
  x.putImageData(im, 0, 0);
}

// flou gaussien séparable
function flou(a, l, h, s) {
  const R = Math.ceil(s * 2.6);
  const K = new Float32Array(R + 1);
  let somme = 0;
  for (let i = 0; i <= R; i++) {
    K[i] = Math.exp((-i * i) / (2 * s * s));
    somme += i ? 2 * K[i] : K[i];
  }
  for (let i = 0; i <= R; i++) K[i] /= somme;
  const passe = (e, n, m, pas, saut) => {
    const z = new Float32Array(e.length);
    for (let j = 0; j < m; j++) {
      for (let i = 0; i < n; i++) {
        const o = j * saut;
        let v = e[o + i * pas] * K[0];
        for (let q = 1; q <= R; q++) {
          v += K[q] * (e[o + Math.max(0, i - q) * pas] + e[o + Math.min(n - 1, i + q) * pas]);
        }
        z[o + i * pas] = v;
      }
    }
    return z;
  };
  return passe(passe(a, l, h, 1, l), h, l, l, 1);
}

// aplatit les détails sans toucher aux contours, comme au pinceau (filtre de Kuwahara, par sommes cumulées)
function pinceau(a, l, h, r) {
  const W = l + 1;
  const S = new Float64Array(W * (h + 1));
  const Q = new Float64Array(W * (h + 1));
  const z = new Float32Array(l * h);
  for (let y = 0; y < h; y++) {
    let s = 0;
    let q = 0;
    for (let i = 0; i < l; i++) {
      const v = a[y * l + i];
      s += v;
      q += v * v;
      S[(y + 1) * W + i + 1] = S[y * W + i + 1] + s;
      Q[(y + 1) * W + i + 1] = Q[y * W + i + 1] + q;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let i = 0; i < l; i++) {
      let best = 1e9;
      let v = 0;
      for (let k = 0; k < 4; k++) {
        const x0 = Math.max(0, k & 1 ? i : i - r);
        const x1 = Math.min(l, (k & 1 ? i + r : i) + 1);
        const y0 = Math.max(0, k & 2 ? y : y - r);
        const y1 = Math.min(h, (k & 2 ? y + r : y) + 1);
        const n = (x1 - x0) * (y1 - y0);
        const A = y0 * W;
        const B = y1 * W;
        const m = (S[B + x1] - S[A + x1] - S[B + x0] + S[A + x0]) / n;
        const e = (Q[B + x1] - Q[A + x1] - Q[B + x0] + Q[A + x0]) / n - m * m;
        if (e < best) {
          best = e;
          v = m;
        }
      }
      z[y * l + i] = v;
    }
  }
  return z;
}

// réglages des trois styles dessinés (voir enDessin)
export const REGLAGES_STYLES = {
  leger: { r: 4, tons: 6, doux: 0.3, trait: 1.5, seuil: 0.016, miettes: 160 },
  dessin: { r: 6, tons: 5, doux: 0.12, trait: 2.3, seuil: 0.014, miettes: 320 },
  encre: { r: 8, tons: 4, doux: 0.06, trait: 3, seuil: 0.012, miettes: 600 },
};

// niveaux de gris de 0 à 1, contrastes étalés et lumière moyenne ramenée vers le milieu
export function gris(d, n) {
  const g = new Float32Array(n);
  const hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) {
    const v = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) / 256;
    g[i] = v;
    hist[v | 0]++;
  }
  const rang = p => {
    let s = 0;
    let v = 0;
    while (v < 255 && (s += hist[v]) < n * p) v++;
    return v;
  };
  const lo = rang(0.01);
  const hi = Math.max(lo + 1, rang(0.99));
  const med = Math.min(0.62, Math.max(0.3, (rang(0.5) - lo) / (hi - lo)));
  const gam = Math.log(0.52) / Math.log(med);
  // lumière moyenne ramenée au milieu
  for (let i = 0; i < n; i++) g[i] = Math.pow(Math.min(1, Math.max(0, (g[i] - lo) / (hi - lo))), gam);
  return g;
}

// photo → dessin : aplats de quelques tons, trame dans les ombres, contours à l'encre
export function enDessin(x, C, l, h, s, q0) {
  const o = {
    r: Math.max(1, Math.round(s.r * q0)),
    tons: s.tons,
    doux: s.doux,
    trait: Math.max(0.7, s.trait * q0),
    seuil: s.seuil,
    miettes: s.miettes * q0 * q0,
  };
  const im = x.getImageData(0, 0, l, h);
  const d = im.data;
  const n = l * h;
  const g = gris(d, n);
  const plat = flou(pinceau(pinceau(g, l, h, o.r), l, h, Math.ceil(o.r / 2)), l, h, Math.max(0.5, q0));
  // zones calmes (fond, ciel) : on lisse fort, sinon elles se couvrent de taches à la limite entre deux tons
  const large = flou(plat, l, h, 9 * q0);
  const ecart = new Float32Array(n);
  for (let i = 0; i < n; i++) ecart[i] = Math.abs(plat[i] - large[i]);
  const bouge = flou(ecart, l, h, 5 * q0);
  const tonal = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const q = Math.min(1, Math.max(0, (bouge[i] - 0.012) / 0.03));
    tonal[i] = large[i] + (plat[i] - large[i]) * q;
  }
  // contours : côté sombre de chaque bord, puis on efface les miettes
  const T = new Float32Array(n);
  const a = flou(plat, l, h, o.trait);
  const b = flou(plat, l, h, o.trait * 1.7);
  for (let i = 0; i < n; i++) T[i] = Math.min(1, Math.max(0, (b[i] - a[i] - o.seuil) / o.seuil));
  const vu = new Uint8Array(n);
  const pile = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    if (T[i] > 0 && !vu[i]) {
      let q = 0;
      let f = 1;
      pile[0] = i;
      vu[i] = 1;
      while (q < f) {
        const c = pile[q++];
        const cx = c % l;
        for (const v of [cx ? c - 1 : -1, cx < l - 1 ? c + 1 : -1, c - l, c + l]) {
          if (v >= 0 && v < n && T[v] > 0 && !vu[v]) {
            vu[v] = 1;
            pile[f++] = v;
          }
        }
      }
      if (f < o.miettes) for (let k = 0; k < f; k++) T[pile[k]] = 0;
    }
  }
  const rampe = [
    [0, C.trait],
    [0.25, mele(C.moyen, C.trait, 0.55)],
    [0.5, C.moyen],
    [0.78, C.clair],
    [1, mele(C.clair, '#ffffff', 0.65)],
  ].map(([p, c]) => [p, rvb(c)]);
  const ton = t => {
    let k = 1;
    while (rampe[k][0] < t) k++;
    const [p0, A] = rampe[k - 1];
    const [p1, B] = rampe[k];
    const q = (t - p0) / (p1 - p0);
    return A.map((v, j) => v + (B[j] - v) * q);
  };
  const tons = Array.from({ length: o.tons }, (_, k) => ton(k / (o.tons - 1)));
  const pt = rvb(mele(C.moyen, C.trait, 0.6));
  const en = rvb(mele(C.trait, '#000000', 0.25));
  for (let i = 0; i < n; i++) {
    const v = Math.min(0.9999, Math.max(0, tonal[i])) * (o.tons - 1);
    const k = v | 0;
    const q = Math.min(1, Math.max(0, (v - k - 0.5) / o.doux + 0.5));
    const A = tons[k];
    const B = tons[k + 1];
    const px = (i % l) / q0;
    const py = ((i / l) | 0) / q0;
    const u = (px % 16) - (py % 16 < 8 ? 4 : 12);
    const w = (py % 8) - 4;
    const p =
      Math.min(1, Math.max(0, (3.3 - Math.sqrt(u * u + w * w)) * q0 + 0.5)) *
      (v / (o.tons - 1) > 0.8 ? 0.14 : 0.42);
    for (let j = 0; j < 3; j++) {
      let c = A[j] + (B[j] - A[j]) * q;
      c += (pt[j] - c) * p;
      d[i * 4 + j] = c + (en[j] - c) * T[i];
    }
    d[i * 4 + 3] = 255;
  }
  x.putImageData(im, 0, 0);
}

// gros points de journal, plus ou moins larges selon l'ombre
export function enPoints(x, C, l, h, q) {
  const im = x.getImageData(0, 0, l, h);
  const d = im.data;
  const n = l * h;
  const g = flou(gris(d, n), l, h, 2 * q);
  const autour = flou(g, l, h, 22 * q);
  const A = 10 * q;
  const R2 = Math.SQRT1_2;
  const clair = rvb(mele(C.clair, '#ffffff', 0.25));
  const fonce = rvb(mele(C.moyen, C.trait, 0.72));
  for (let i = 0; i < n; i++) {
    const px = i % l;
    const py = (i / l) | 0;
    const u = Math.round(((px + py) * R2) / A) * A;
    const v = Math.round(((px - py) * R2) / A) * A;
    const cx = (u + v) * R2;
    const cy = (u - v) * R2;
    const c = Math.min(h - 1, Math.max(0, Math.round(cy))) * l + Math.min(l - 1, Math.max(0, Math.round(cx)));
    // contraste local renforcé, sinon les yeux se perdent
    const s = 0.16 + 0.84 * g[c] + 1.1 * (g[c] - autour[c]);
    const ray = A * 0.76 * Math.sqrt(Math.max(0, 1 - s)) - 0.5 * q;
    const p = Math.min(1, Math.max(0, ray - Math.hypot(px - cx, py - cy) + 0.5));
    for (let j = 0; j < 3; j++) d[i * 4 + j] = clair[j] + (fonce[j] - clair[j]) * p;
    d[i * 4 + 3] = 255;
  }
  x.putImageData(im, 0, 0);
}

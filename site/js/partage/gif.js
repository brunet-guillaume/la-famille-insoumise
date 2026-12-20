// Encodeur GIF : une seule palette de 255 couleurs, et seulement les pixels qui changent d'une image à l'autre.

const TRAME = 12; // force de la trame qui adoucit les dégradés
const MARGE = 160; // écart de couleur en dessous duquel un pixel n'est pas redessiné

// image : fonction i → ImageData ; renvoie un Blob, ou null si « encore » répond non entre deux images
export async function encodeGif({ l, h, nb, delai, image, avance = () => {}, encore = () => true }) {
  const pause = () => new Promise(ok => setTimeout(ok));
  const N = l * h;
  // palette : découpage par variance d'un histogramme de toute l'animation, puis deux passes de recentrage
  const hist = new Float64Array(32768 * 4);
  for (let i = 0; i < nb; i += Math.max(1, Math.floor(nb / 8))) {
    const d = image(i).data;
    for (let k = i % 3; k < N; k += 3) {
      const a = k * 4;
      const c = (((d[a] >> 3) << 10) | ((d[a + 1] >> 3) << 5) | (d[a + 2] >> 3)) * 4;
      hist[c]++;
      hist[c + 1] += d[a];
      hist[c + 2] += d[a + 1];
      hist[c + 3] += d[a + 2];
    }
    await pause();
    if (!encore()) return null;
  }
  const pts = [];
  for (let c = 0; c < hist.length; c += 4) {
    if (hist[c]) {
      // puissance 0,7 : les reflets rares gardent leurs couleurs
      pts.push([hist[c + 1] / hist[c], hist[c + 2] / hist[c], hist[c + 3] / hist[c], Math.pow(hist[c], 0.7)]);
    }
  }
  const mesure = b => {
    let n = 0;
    const s = [0, 0, 0];
    const q = [0, 0, 0];
    for (const p of b) {
      n += p[3];
      for (let k = 0; k < 3; k++) {
        s[k] += p[k] * p[3];
        q[k] += p[k] * p[k] * p[3];
      }
    }
    const v = q.map((e, k) => (e - (s[k] * s[k]) / n) * [1, 1.6, 0.7][k]);
    const axe = v.indexOf(Math.max(...v));
    return { b, n, m: s.map(e => e / n), v: v[axe], axe };
  };
  const boites = [mesure(pts)];
  while (boites.length < 255) {
    let i = 0;
    boites.forEach((b, k) => {
      if (b.v > boites[i].v) i = k;
    });
    const { b, axe, m } = boites[i];
    const g = b.filter(p => p[axe] <= m[axe]);
    const d = b.filter(p => p[axe] > m[axe]);
    if (!g.length || !d.length) break;
    boites.splice(i, 1, mesure(g), mesure(d));
  }
  const pal = boites.map(b => b.m);
  const proche = (r, g, b) => {
    let q = 1e9;
    let j = 0;
    for (let k = 0; k < pal.length; k++) {
      const p = pal[k];
      const x = r - p[0];
      const y = g - p[1];
      const z = b - p[2];
      const e = x * x + 1.6 * y * y + 0.7 * z * z;
      if (e < q) {
        q = e;
        j = k;
      }
    }
    return j;
  };
  for (let t = 0; t < 2; t++) {
    const s = pal.map(() => [0, 0, 0, 0]);
    for (const p of pts) {
      const q = s[proche(p[0], p[1], p[2])];
      for (let k = 0; k < 3; k++) q[k] += p[k] * p[3];
      q[3] += p[3];
    }
    s.forEach((q, k) => {
      if (q[3]) pal[k] = [q[0] / q[3], q[1] / q[3], q[2] / q[3]];
    });
    await pause();
  }
  const coul = new Uint8Array(768);
  pal.forEach((p, k) =>
    p.forEach((v, j) => {
      coul[k * 3 + j] = Math.round(v);
    }),
  );
  const table = new Int16Array(262144).fill(-1); // couleur sur 18 bits → palette, remplie au fur et à mesure
  const grain = new Float32Array(N);
  // trame fixe : elle ne fourmille pas
  for (let y = 0, k = 0; y < h; y++) {
    for (let q = 0; q < l; q++, k++) {
      const v = 52.9829189 * ((0.06711056 * q + 0.00583715 * y) % 1);
      grain[k] = (v - Math.floor(v) - 0.5) * TRAME;
    }
  }

  const morceaux = [];
  const mot = v => [v & 255, v >> 8];
  morceaux.push(
    new Uint8Array([...'GIF89a'].map(c => c.charCodeAt(0)).concat(mot(l), mot(h), [0xf7, 0, 0])),
    coul,
    new Uint8Array([0x21, 0xff, 11, ...[...'NETSCAPE2.0'].map(c => c.charCodeAt(0)), 3, 1, 0, 0, 0]),
  );
  const vu = new Uint8Array(N).fill(255);
  const idx = new Uint8Array(N);
  const suite = new Int32Array(1 << 20);
  let tour = 0;
  for (let i = 0; i < nb; i++) {
    const d = image(i).data;
    let x0 = l;
    let x1 = -1;
    let y0 = h;
    let y1 = -1;
    for (let y = 0, k = 0, a = 0; y < h; y++) {
      for (let q = 0; q < l; q++, k++, a += 4) {
        const t = grain[k];
        const r = Math.max(0, Math.min(255, d[a] + t));
        const g = Math.max(0, Math.min(255, d[a + 1] + t));
        const b = Math.max(0, Math.min(255, d[a + 2] + t));
        const v = vu[k];
        // assez proche : le pixel déjà affiché reste
        if (i) {
          const e = v * 3;
          const p = r - coul[e];
          const s = g - coul[e + 1];
          const u = b - coul[e + 2];
          if (p * p + 1.6 * s * s + 0.7 * u * u < MARGE) {
            idx[k] = 255;
            continue;
          }
        }
        const c = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
        let n = table[c];
        if (n < 0) n = table[c] = proche(((r >> 2) << 2) + 2, ((g >> 2) << 2) + 2, ((b >> 2) << 2) + 2);
        if (i && n === v) {
          idx[k] = 255;
          continue;
        }
        idx[k] = vu[k] = n;
        if (q < x0) x0 = q;
        if (q > x1) x1 = q;
        if (y < y0) y0 = y;
        y1 = y;
      }
    }
    if (x1 < 0) x0 = x1 = y0 = y1 = 0;
    const lw = x1 - x0 + 1;
    const lh = y1 - y0 + 1;
    morceaux.push(
      new Uint8Array([
        0x21,
        0xf9,
        4,
        i ? 5 : 4,
        ...mot(delai),
        255,
        0,
        0x2c,
        ...mot(x0),
        ...mot(y0),
        ...mot(lw),
        ...mot(lh),
        0,
        8,
      ]),
    );
    // LZW, en blocs de 255 octets
    let s = new Uint8Array(N + 4096);
    let n = 1;
    let debut = 0;
    let acc = 0;
    let nbits = 0;
    let taille = 9;
    let libre = 258;
    let pre = -1;
    tour++;
    const octet = v => {
      if (n - debut > 255) {
        s[debut] = 255;
        debut = n++;
      }
      if (n + 2 > s.length) {
        const z = new Uint8Array(s.length * 2);
        z.set(s);
        s = z;
      }
      s[n++] = v;
    };
    const code = c => {
      acc |= c << nbits;
      nbits += taille;
      while (nbits >= 8) {
        octet(acc & 255);
        acc >>>= 8;
        nbits -= 8;
      }
    };
    code(256);
    for (let y = y0; y <= y1; y++) {
      for (let k = y * l + x0, f = k + lw; k < f; k++) {
        const c = idx[k];
        if (pre < 0) {
          pre = c;
          continue;
        }
        const cle = (pre << 8) | c;
        const e = suite[cle];
        if (e >>> 12 === tour) {
          pre = e & 4095;
          continue;
        }
        code(pre);
        if (libre < 4096) {
          suite[cle] = (tour << 12) | libre++;
          if (libre > 1 << taille && taille < 12) taille++;
        } else {
          code(256);
          taille = 9;
          libre = 258;
          tour++;
        }
        pre = c;
      }
    }
    code(pre);
    if (libre === 1 << taille && taille < 12) taille++;
    code(257);
    if (nbits) octet(acc & 255);
    s[debut] = n - debut - 1;
    if (s[debut]) s[n++] = 0;
    morceaux.push(s.slice(0, n));
    avance((i + 1) / nb);
    await pause();
    if (!encore()) return null;
  }
  morceaux.push(new Uint8Array([0x3b]));
  return new Blob(morceaux, { type: 'image/gif' });
}

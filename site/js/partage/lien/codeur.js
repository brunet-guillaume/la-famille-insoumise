// Codeur arithmétique adaptatif, dans les deux sens : avec des octets il les lit, sinon il les écrit.
// Chaque bit prend d'autant moins de place qu'il était prévisible, d'après ceux qui l'ont précédé.

// apprend vite au début, puis se stabilise
const PAS = Array.from({ length: 40 }, (_, n) => Math.max(6, Math.round(256 / (n + 2))));
export const modele = n => ({ p: new Uint16Array(n).fill(16384), n: new Uint8Array(n) });

export const apprend = (m, i, b) => {
  m.p[i] += (((b ? 32 : 32736) - m.p[i]) * PAS[m.n[i]]) >> 8;
  if (m.n[i] < 39) m.n[i]++;
};

export function flux(o) {
  const lire = !!o;
  const s = [];
  let bas = 0;
  let plage = 4294967295;
  let garde = 0;
  let n = 1;
  let k = 0;
  let passes = 0;
  const octet = () => (k < o.length ? o[k++] : 0);
  const sort = () => {
    if (bas < 4278190080 || bas >= 4294967296) {
      const r = bas >= 4294967296 ? 1 : 0;
      let t = garde;
      do {
        s.push((t + r) & 255);
        t = 255;
      } while (--n);
      garde = Math.floor(bas / 16777216) & 255;
    }
    n++;
    bas = (bas % 16777216) * 256;
  };
  if (lire) for (let i = 0; i < 4; i++) bas = bas * 256 + octet();
  const bit = (p, b) => {
    // p : chance d'avoir un 0, sur 32768
    const c = (plage >>> 15) * p;
    if (lire) b = bas >= c ? 1 : 0;
    if (b) {
      bas += lire ? -c : c;
      plage -= c;
    } else {
      plage = c;
    }
    while (plage < 16777216) {
      plage *= 256;
      passes++;
      if (lire) bas = bas * 256 + octet();
      else sort();
    }
    return b;
  };
  return {
    lire,
    bit,
    passes: () => passes, // octets consommés, identique à l'aller et au retour : sert de budget
    code(m, i, b) {
      b = bit(m.p[i], b);
      apprend(m, i, b);
      return b;
    },
    fin() {
      for (let i = 0; i < 5; i++) sort();
      s.shift();
      while (s.length && !s[s.length - 1]) s.pop();
      return s;
    },
  };
}

// entier positif : sa longueur en bits (apprise), puis ses bits
export function nombre(f, m, d, v = 0) {
  v++;
  let l = 0;
  const L = f.lire ? 0 : 31 - Math.clz32(v);
  while (l < 16 && f.code(m, d + l, l < L ? 1 : 0)) l++;
  let r = 1;
  for (let j = l - 1; j >= 0; j--) {
    r = r * 2 + (j === l - 1 ? f.code(m, d + 17 + l, (v >> j) & 1) : f.bit(16384, (v >> j) & 1));
  }
  return r - 1;
}

export const signe = (f, m, d, v = 0) => {
  const z = nombre(f, m, d, v > 0 ? v * 2 - 1 : -v * 2);
  return z & 1 ? (z + 1) / 2 : -z / 2;
};

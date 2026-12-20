// Couleurs des cartes : celles des 7 familles, et les nuances tirées d'une couleur choisie.

export const ENCRE = '#231e21';

export const COULEURS = [
  { fond: '#a2d959', clair: '#d2eb98', moyen: '#63b739', trait: '#131f18' },
  { fond: '#664faa', clair: '#b593d0', moyen: '#5040a0', trait: '#100e20' },
  { fond: '#f9ae5d', clair: '#fccf8c', moyen: '#f88131', trait: '#132115' },
  { fond: '#f8ef54', clair: '#f6f791', moyen: '#fcce1b', trait: '#112016' },
  { fond: '#67ccd4', clair: '#a0e0e0', moyen: '#4ac0c3', trait: '#0c1f21' },
  { fond: '#536cbe', clair: '#9eaedf', moyen: '#3953b0', trait: '#0c1320' },
  { fond: '#e234a3', clair: '#ee8aca', moyen: '#c51679', trait: '#180a11' },
];

export const rvb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));

export const mele = (a, b, t) => {
  const A = rvb(a);
  const B = rvb(b);
  return (
    '#' +
    A.map((v, i) =>
      Math.round(v + (B[i] - v) * t)
        .toString(16)
        .padStart(2, '0'),
    ).join('')
  );
};

export const sombre = c => {
  const [r, v, b] = rvb(c);
  return 0.3 * r + 0.59 * v + 0.11 * b < 95;
};

export const nuances = c => ({
  fond: mele(c, '#ffffff', 0.28),
  clair: mele(c, '#ffffff', 0.6),
  moyen: c,
  trait: mele(c, '#0c0c10', 0.9),
});

// Majuscules des noms, comme dans le jeu.

// ce qui désigne une famille inventée : son nom, sans majuscules
export const clefFamille = nom => nom.trim().toLowerCase();

// majuscules comme dans le jeu : « le beau-père » devient « Le Beau-Père » (pas les petits mots : « La
// Voisine du Dessus »), et « famille des… » devient « Famille des… »
const PETITS = /^(de|du|des|d|à|au|aux|en|et|ou|la|le|les|l|un|une|sur|sous|chez|qui|que)$/i;
const haute = l => l.toLocaleUpperCase('fr');
// tapé tout en majuscules
const basse = s => (s.length < 5 || /\p{Ll}/u.test(s) ? s : s.toLocaleLowerCase('fr'));

export const majusculesNom = s =>
  basse(s.trim()).replace(/[\p{L}\p{M}\d]+/gu, (mot, k) =>
    k && PETITS.test(mot) ? mot : mot.replace(/^\p{L}/u, haute),
  );

export const majusculePhrase = s => basse(s.trim()).replace(/^[^\p{L}\d]*\p{L}/u, haute);

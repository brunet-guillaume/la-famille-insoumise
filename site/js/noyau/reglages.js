// Réglages choisis par l'utilisateur (la fenêtre elle-même est dans fenetres/reglages.js).

import { memoire } from './memoire.js';

// ne garde que des valeurs valables : sert aussi à relire une sauvegarde
export const valideReglages = o => ({
  // familles absentes de la main : de 0 à 6, ou le nom d'une famille inventée
  masquees: Array.isArray(o?.masquees)
    ? o.masquees.filter(g => typeof g === 'string' || (g >= 0 && g < 7))
    : [],
  perso: o?.perso === 'famille' ? 'famille' : 'fin', // cartes perso à la fin de la main, ou avec leur famille
  gyro: o?.gyro === true, // pencher le téléphone
  leger: o?.leger === true, // effets allégés
  calme: o?.calme === true, // moins d'animations
});

export const reglages = valideReglages(memoire.lit('lfi-reglages', {}));
export const gardeReglages = () => memoire.ecrit('lfi-reglages', reglages);

export function demasque(groupe) {
  reglages.masquees = reglages.masquees.filter(g => g !== groupe);
  gardeReglages();
}

// moins d'animations : le réglage du téléphone compte aussi
export const animationsReduites = matchMedia('(prefers-reduced-motion: reduce)');
export const sobre = () => reglages.calme || animationsReduites.matches;

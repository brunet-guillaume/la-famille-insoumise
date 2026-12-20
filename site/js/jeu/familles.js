// Les 7 familles du jeu, et ce qui distingue ses 42 cartes des cartes perso.
// Les cartes perso s'ajoutent à la suite des 42 dans CARTES : elles ont en plus un « id » et un « groupe ».

import { CARTES } from '../donnees/cartes.js';

export const NB_JEU = CARTES.length;
export const PAR_FAMILLE = 6;

export const FAMILLES = [
  'Famille des dégoûtés',
  'Famille des « en même temps »',
  'Famille des « oui, mais… »',
  'Famille qui se fait du souci pour les plus riches',
  'Famille accro aux TikToks de Bardella',
  'Famille qui regarde trop la télé',
  'Famille qui ne parle pas de politique',
];

export const couleurFamille = f => CARTES[f * PAR_FAMILLE].couleur;

// la famille d'une carte : de 0 à 6, ou le nom d'une famille inventée
export const groupe = i => (i < NB_JEU ? Math.floor(i / PAR_FAMILLE) : CARTES[i].groupe);

// ce qui désigne une carte dans la collection enregistrée
export const cleCarte = i => (i < NB_JEU ? i : CARTES[i].id);

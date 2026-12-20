// « Crée ta carte » : la carte en cours de création, et ce que tous les morceaux du formulaire partagent.

import { $ } from '../noyau/dom.js';
import * as CartePerso from './modele.js';

export const atelier = {
  carte: null, // la carte en cours ; null une fois enregistrée
  depart: null, // une carte déjà enregistrée, telle qu'elle était à l'ouverture (voir changements.js)
  enregistrement: null, // promesse, le temps d'enregistrer la carte
  photo: null, // sa photo, prête à dessiner : { photo: canvas, x, y, zoom, style }
  hauteur: 467, // hauteur du cadre de l'illustration : elle dépend de la longueur des textes
  effaces: null, // traits effacés, pour que « annuler » les ramène
  enGeste: false, // la photo est en train d'être cadrée
  rappel: '', // ce qui manque à la carte, jusqu'à la prochaine modification
  sansPolice: false, // les polices n'ont pas pu se charger
  sansBrouillon: false, // le brouillon n'a pas pu être gardé
};

export const pinceau = { encre: 'noir', taille: 13, aplat: false };

export const fenetreCreer = $('creerSheet');
export const COULEURS_LIBRES = ['#1f9e8f', '#e8505b', '#9a5b2e', '#2f8f4e', '#1d8fd1', '#8e44c9', '#7b828c'];

export const ENCRES = [
  ['noir', 'Noir'],
  ['fonce', 'Foncé'],
  ['moyen', 'Couleur de la famille'],
  ['clair', 'Clair'],
  ['blanc', 'Blanc'],
];

export const TAILLES = [6, 13, 28];

export const STYLES = [
  ['', 'Photo'],
  ['leger', 'Léger'],
  ['dessin', 'Dessin'],
  ['encre', 'Encre'],
  ['points', 'Points'],
];

export const LARGEUR_CADRE = 1013;
export const HAUTEUR_CADRE = 467; // planche à dessin, aux cotes du cadre de l'illustration

export const carteVierge = () => ({
  id: 'brouillon',
  nom: '',
  num: 7,
  famille: 0,
  famNom: '',
  famCouleur: COULEURS_LIBRES[0],
  idee: '',
  args: [''],
  illus: {
    mode: 'dessin',
    traits: [],
    h0: HAUTEUR_CADRE,
    photo: null,
    x: 0.5,
    y: 0.5,
    zoom: 1,
    style: 'dessin',
  },
});

export const familleCarte = () =>
  atelier.carte.famille === 'perso'
    ? { nom: atelier.carte.famNom || 'Famille à toi', couleur: atelier.carte.famCouleur }
    : atelier.carte.famille;

export const teintes = () =>
  atelier.carte.famille === 'perso'
    ? CartePerso.nuances(atelier.carte.famCouleur)
    : CartePerso.COULEURS[atelier.carte.famille];

// les deux calques, la photo dessous et le dessin dessus ; illus.mode dit lequel on modifie
export const illustrationCarte = () => {
  const { x, y, zoom, style, traits, h0 } = atelier.carte.illus;
  return Object.assign(atelier.photo || {}, { x, y, zoom, style, traits, h0 });
};

// ----- petits groupes de boutons dont un seul est choisi -----
export function choixUnique(ou, liste, dessine, choisi, action) {
  ou.textContent = '';
  liste.forEach(v => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', v === choisi());
    dessine(b, v);
    ou.append(b);
    b.addEventListener('click', () => {
      action(v);
      [...ou.querySelectorAll('[role=radio]')].forEach(q => q.setAttribute('aria-checked', q === b));
    });
  });
}

// cartes d'avant les calques : un seul des deux servait
export const completeCalques = i => {
  if (!i.h0) {
    i.h0 = HAUTEUR_CADRE;
    if (i.mode === 'photo') i.traits = [];
    else i.photo = null;
  }
  return i;
};

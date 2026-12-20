// Accès à la page : recherche d'un élément, éléments utilisés partout, petits outils d'affichage.

export const $ = id => document.getElementById(id);

export const plateau = $('stage'); // zone tactile autour de la grande carte
export const scene = $('scene'); // cadre de la grande carte, placé par disposeCarte()
export const coucheCarte = $('cardLayer');
export const carteEl = $('card');
export const canvas = $('gl'); // la face de la carte, dessinée par le shader
export const fantome = $('ghost'); // image de la carte qui repart vers la main
export const mainEl = $('hand');

// prévient le reste de l'app : « fenetre » (ouverte ou fermée) et « jouee », écoutés par les premiers gestes
// et les astuces
export const annonce = (nom, detail) => window.dispatchEvent(new CustomEvent(nom, { detail }));

// change le texte d'un bouton ; charge : avec l'anneau d'attente
export function texteBouton(id, texte, charge) {
  $(id).lastElementChild.textContent = texte;
  $(id).classList.toggle('charge', !!charge);
}

// laisse l'écran se dessiner avant un long calcul
export const respire = () => new Promise(ok => requestAnimationFrame(() => setTimeout(ok)));

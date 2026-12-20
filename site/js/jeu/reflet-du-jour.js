// Carte du jour : un reflet la première fois de la journée, et une nouvelle carte si l'app est restée ouverte.

import { memoire } from '../noyau/memoire.js';
import { arrivee, choisis, courante } from './navigation.js';
import { changeDeJour, duJour } from './ouverture.js';
import { afficheTitre } from './titre.js';
import { lanceEclat } from '../rendu/boucle.js';
import { annuleZoom } from '../gestes/zoom.js';
import { fenetreOuverte } from '../fenetres/fenetres.js';

function brille() {
  if (memoire.lit('lfi-jour', 0) === duJour.jour || courante !== duJour.i) return;
  if (fenetreOuverte || arrivee) return;
  memoire.ecrit('lfi-jour', duJour.jour);
  lanceEclat(false);
}

export const prepareReflet = () => setTimeout(brille, 1500);

function nouveauJour() {
  if (document.hidden) return;
  if (fenetreOuverte) {
    window.addEventListener('fenetre', () => setTimeout(nouveauJour), { once: true }); // à sa fermeture
    return;
  }
  if (!changeDeJour()) return;
  afficheTitre(courante);
  if (duJour.i < 0) return;
  annuleZoom();
  if (duJour.i !== courante) choisis(duJour.i);
  prepareReflet();
}

document.addEventListener('visibilitychange', nouveauJour);

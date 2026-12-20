// Raccourcis du clavier. Chargé en dernier : Échap ferme d'abord un petit menu (voir menus.js), puis la fenêtre.

import { avance } from '../jeu/navigation.js';
import { retourne } from '../gestes/inclinaison.js';
import { fenetreOuverte, fermeFenetre } from '../fenetres/fenetres.js';
import { ouvreRecherche } from '../fenetres/recherche.js';

window.addEventListener('keydown', e => e.key === 'Escape' && fermeFenetre(), true);

// un bouton cliqué à la souris ne reste pas choisi : espace rappuierait dessus au lieu de retourner la carte
window.addEventListener('click', e => {
  if (e.detail && !fenetreOuverte) e.target.closest('button')?.blur();
});

window.addEventListener('keydown', e => {
  if (fenetreOuverte || document.querySelector('.menu.on')) return;
  if (e.key === 'ArrowRight') avance(1);
  if (e.key === 'ArrowLeft') avance(-1);
  if (e.key === ' ' && !e.target.closest('button')) retourne(); // sur un bouton, espace appuie dessus
  if (e.key === '/') {
    e.preventDefault();
    ouvreRecherche();
  }
});

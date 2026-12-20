// Raccourcis du clavier. Chargé en dernier : Échap ferme d'abord un petit menu (voir menus.js), puis la fenêtre.

import { avance } from '../jeu/navigation.js';
import { retourne } from '../gestes/inclinaison.js';
import { fenetreOuverte, fermeFenetre } from '../fenetres/fenetres.js';
import { ouvreRecherche } from '../fenetres/recherche.js';

window.addEventListener('keydown', e => e.key === 'Escape' && fermeFenetre(), true);

window.addEventListener('keydown', e => {
  if (fenetreOuverte) return;
  if (e.key === 'ArrowRight') avance(1);
  if (e.key === 'ArrowLeft') avance(-1);
  if (e.key === ' ') retourne();
  if (e.key === '/') {
    e.preventDefault();
    ouvreRecherche();
  }
});

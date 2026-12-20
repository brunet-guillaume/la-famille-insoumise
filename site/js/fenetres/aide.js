// La fenêtre ?, et le mail déjà préparé pour signaler une mise à jour du kit.

import { CARTES } from '../donnees/cartes.js';
import { $ } from '../noyau/dom.js';
import { courante } from '../jeu/navigation.js';
import { ouvreFenetre } from './fenetres.js';

// assemblée ici pour que les robots à spam ne la trouvent pas
const ADRESSE = ['7familles', 'umebrunet.fr'].join('@');

// depuis la fenêtre i, le mail parle de la carte affichée
export function prepareMails() {
  const c = CARTES[courante];
  const carte = `${c.nom} (${c.famille}, carte ${c.num})`;
  document.querySelectorAll('[data-signal]').forEach(lien => {
    const surCarte = lien.dataset.signal === 'carte';
    const objet = 'Mise à jour du kit' + (surCarte ? ` : ${carte}` : '');
    const corps = `Carte : ${surCarte ? carte : ''}\r\n\r\nCe qui a changé : `;
    lien.href = `mailto:${ADRESSE}?subject=${encodeURIComponent(objet)}&body=${encodeURIComponent(corps)}`;
  });
}

// l'adresse, à côté du lien : se copie d'un toucher
document.querySelectorAll('[data-mail]').forEach(b => {
  b.textContent = ADRESSE;
  b.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(ADRESSE);
      b.textContent = 'Adresse copiée';
    } catch (e) {
      b.textContent = 'Copie impossible';
    }
    setTimeout(() => {
      b.textContent = ADRESSE;
    }, 1500);
  });
});

$('helpBtn').addEventListener('click', () => ouvreFenetre('helpSheet'));

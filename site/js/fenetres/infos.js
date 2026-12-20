// La fenêtre i : les arguments de la carte, en grand.

import { CARTES } from '../donnees/cartes.js';
import { $ } from '../noyau/dom.js';
import { afficheCollection } from '../jeu/collection.js';
import { courante } from '../jeu/navigation.js';
import { ouvreFenetre } from './fenetres.js';
import { preparePartage } from '../partage/partage.js';

export function remplitInfos() {
  const c = CARTES[courante];
  const fenetre = $('infoSheet');
  fenetre.style.setProperty('--fc', c.couleur);
  fenetre.classList.toggle('mienne', !!c.id);
  $('iDot').style.background = c.couleur;
  $('iFam').textContent = `${c.famille} · carte ${c.num}`;
  $('infoTitle').textContent = c.nom;
  $('iIdea').textContent = c.idee;
  $('iArgs').replaceChildren(
    ...c.args.map(argument => {
      const li = document.createElement('li');
      li.textContent = argument;
      return li;
    }),
  );
  preparePartage(c);
  afficheCollection();
}

$('infoBtn').addEventListener('click', () => ouvreFenetre('infoSheet'));

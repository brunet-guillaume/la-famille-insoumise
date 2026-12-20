// Ouvrir et fermer les fenêtres qui montent du bas de l'écran (aide, infos, collection, réglages, recherche…).

import { $, annonce } from '../noyau/dom.js';
import { prepareMails } from './aide.js';
import { remplitInfos } from './infos.js';
import { atelier } from '../perso/atelier.js';
import { changementsPerdus } from '../perso/changements.js';
import { quitteFormulaire } from '../perso/formulaire.js';
import { oublieLien } from '../partage/recue.js';

const voile = $('sheetBg');
export let fenetreOuverte = null;

export function ouvreFenetre(id) {
  if (id === 'infoSheet') remplitInfos();
  prepareMails();
  fenetreOuverte = $(id);
  fenetreOuverte.scrollTop = 0;
  fenetreOuverte.classList.add('on');
  voile.classList.add('on');
  fenetreOuverte.querySelector('[data-close]').focus({ preventScroll: true });
  annonce('fenetre', id);
}

export function fermeFenetre() {
  if (!fenetreOuverte) return;
  if (fenetreOuverte.id === 'creerSheet' && atelier.enregistrement) return; // ce sera fait à la fin
  if (fenetreOuverte.contains(document.activeElement)) document.activeElement.blur();
  if (fenetreOuverte.id === 'creerSheet') quitteFormulaire();
  if (fenetreOuverte.id === 'recuSheet') oublieLien();
  fenetreOuverte.classList.remove('on');
  voile.classList.remove('on');
  fenetreOuverte = null;
  annonce('fenetre', '');
}

// fermée à la main (croix, à côté, Échap) : on demande d'abord si des changements seraient perdus
const question = $('quitte');

export function demandeFermeture() {
  if (question.open) return;
  const perdus = fenetreOuverte?.id === 'creerSheet' && changementsPerdus();
  if (perdus && question.showModal) question.showModal();
  else fermeFenetre();
}

$('quitteOui').addEventListener('click', () => {
  question.close();
  fermeFenetre();
});
$('quitteNon').addEventListener('click', () => question.close());
question.addEventListener('click', e => e.target === question && question.close()); // à côté

voile.addEventListener('click', demandeFermeture);
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', demandeFermeture));

for (const id of ['helpSheet', 'infoSheet', 'colSheet', 'recuSheet', 'reglSheet', 'rechSheet']) {
  const el = $(id);
  // le texte défile normalement : ces gestes ne concernent pas la carte
  for (const nom of ['pointerdown', 'wheel']) el.addEventListener(nom, e => e.stopPropagation());
  // une fois le texte défilé, un trait le sépare du titre
  el.addEventListener('scroll', () => el.classList.toggle('defile', el.scrollTop > 2), { passive: true });
}

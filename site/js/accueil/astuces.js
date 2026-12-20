// Astuces : une petite bulle au bon moment, une seule fois chacune.

import { $ } from '../noyau/dom.js';
import { memoire } from '../noyau/memoire.js';
import { cartesJouees } from '../jeu/collection.js';
import { fenetreOuverte } from '../fenetres/fenetres.js';
import { bulle, doigt, entoure } from './bulle.js';
import { guideActif } from './guide.js';

// apres : nombre de cartes jouées à partir duquel l'astuce se montre
const ASTUCES = [
  { id: 'partage', cible: 'partBtn', apres: 1, texte: 'Elle a fait mouche ? Envoie-la à tes proches' },
  {
    id: 'cree',
    cible: 'plusBtn',
    apres: 3,
    texte: "Une idée reçue qui n'est pas dans le jeu ? Crée ta carte",
  },
];

const vues = new Set(memoire.lit('lfi-astuces', []));

const marqueVue = id => {
  vues.add(id);
  memoire.ecrit('lfi-astuces', [...vues]);
};

let minuteur = 0;

const fermeAstuce = () => {
  if (!bulle.classList.contains('astuce')) return;
  clearTimeout(minuteur);
  bulle.classList.remove('on');
  doigt.hidden = true;
  minuteur = setTimeout(() => {
    if (bulle.classList.contains('astuce')) bulle.hidden = true;
  }, 300);
};

function montreAstuce(a) {
  // pas le moment : ce sera à la prochaine carte jouée
  if (guideActif() || fenetreOuverte || document.querySelector('.toast.on')) return;
  marqueVue(a.id);
  const b = $(a.cible);
  const r = b.getBoundingClientRect();
  const haut = r.top < innerHeight / 2;
  bulle.hidden = doigt.hidden = false;
  bulle.className = 'guide astuce';
  bulle.querySelector('b').textContent = a.texte;
  bulle.style.top = haut ? r.bottom + 14 + 'px' : 'auto';
  bulle.style.bottom = haut ? 'auto' : innerHeight - r.top + 14 + 'px';
  entoure(b);
  bulle.offsetWidth;
  bulle.classList.add('on');
  doigt.className = 'doigt vise';
  clearTimeout(minuteur);
  minuteur = setTimeout(fermeAstuce, 7000);
}

window.addEventListener('jouee', () => {
  const a = ASTUCES.find(q => !vues.has(q.id) && cartesJouees.size >= q.apres);
  if (a && !guideActif()) setTimeout(montreAstuce, 2600, a);
});

window.addEventListener('pointerdown', fermeAstuce);
window.addEventListener('fenetre', fermeAstuce);
window.addEventListener('resize', fermeAstuce);
// déjà trouvé : plus rien à dire
for (const a of ASTUCES) $(a.cible).addEventListener('click', () => marqueVue(a.id));
$('partageBtn').addEventListener('click', () => marqueVue('partage'));

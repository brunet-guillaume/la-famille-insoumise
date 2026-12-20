// L'aperçu de la carte pendant qu'on la crée, et le brouillon gardé à chaque modification.

import { $ } from '../noyau/dom.js';
import { atelier, familleCarte, illustrationCarte } from './atelier.js';
import { base } from './base.js';
import { echelleCalcul, planche, redessinePlanche } from './cadre.js';
import * as CartePerso from './modele.js';
import { compression } from './photo.js';

export let minuteurApercu = 0;
let apercuDemande = 0;
const SANS_BROUILLON = "Ton brouillon n'est pas gardé : enregistre ta carte avant de quitter.";
export let minuteurBrouillon = 0;

export const donneesCarte = (rapide, fin) => ({
  nom: atelier.carte.nom.trim() || 'Ton personnage',
  num: atelier.carte.num || 1,
  famille: familleCarte(),
  idee: atelier.carte.idee.trim() || 'pense que…',
  args: atelier.carte.args.some(a => a.trim()) ? atelier.carte.args : ['Ton premier argument…'],
  illus: illustrationCarte(),
  rapide,
  q: fin || $('cVue').classList.contains('grand') ? 1 : echelleCalcul,
});

// ----- aperçu : tout de suite pendant la frappe, puis en détail dès qu'on s'arrête (le style d'une photo est
// long à calculer) -----
export function dessineApercu(rapide) {
  if (!atelier.carte) return; // enregistrée entre-temps
  const r = CartePerso.rendre(donneesCarte(rapide), { image: $('cApercu') });
  $('cAlerte').textContent = atelier.sansPolice
    ? "Les polices de la carte n'ont pas pu se charger. Ferme cette fenêtre puis rouvre-la : ton brouillon est gardé."
    : r.trop
      ? 'Ça déborde : raccourcis un peu tes arguments pour que la carte reste lisible.'
      : atelier.rappel || (atelier.sansBrouillon ? SANS_BROUILLON : '');
  $('cSauve').disabled = r.trop || atelier.sansPolice;
  $('cSauve').style.opacity = $('cSauve').disabled ? 0.45 : '';
  atelier.hauteur = r.hauteur;
  // le cadre a toujours la forme qu'il aura sur la carte
  if (planche.height !== atelier.hauteur && !(rapide && atelier.photo)) redessinePlanche();
}

export function aChange() {
  atelier.rappel = '';
  if (!apercuDemande) {
    apercuDemande = requestAnimationFrame(() => {
      apercuDemande = 0;
      dessineApercu(true);
    });
  }
  clearTimeout(minuteurApercu);
  minuteurApercu = setTimeout(() => dessineApercu(false), 450);
  clearTimeout(minuteurBrouillon);
  minuteurBrouillon = setTimeout(gardeBrouillon, 900);
}

export let ecriture = Promise.resolve(); // brouillon à écrire

export function gardeBrouillon() {
  const c = atelier.carte;
  if (c && c.id === 'brouillon' && !atelier.enregistrement) {
    ecriture = compression
      .then(() => (atelier.carte === c || !atelier.carte ? base.ecrit(c) : 0))
      .then(
        () => {
          atelier.sansBrouillon = false;
        },
        () => {
          atelier.sansBrouillon = true;
          $('cAlerte').textContent ||= SANS_BROUILLON;
        },
      );
  }
}

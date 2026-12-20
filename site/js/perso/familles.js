// La famille de la carte : une des 7, ou une famille inventée, avec son nom et sa couleur.

import { CARTES } from '../donnees/cartes.js';
import { $ } from '../noyau/dom.js';
import { FAMILLES, groupe, NB_JEU } from '../jeu/familles.js';
import { aChange } from './apercu.js';
import { atelier, choixUnique, COULEURS_LIBRES, ENCRES, fenetreCreer, pinceau, teintes } from './atelier.js';
import { redessinePlanche } from './cadre.js';
import * as CartePerso from './modele.js';
import { clefFamille, majusculePhrase } from './noms.js';
import { restyle, vignettes } from './photo.js';

export const choixFamille = {
  invente: false, // le + est choisi
  libre: null, // ce qui est écrit dessous, gardé si on passe sur une autre famille
  jointe: null, // la famille inventée choisie, telle qu'elle est pour ses autres cartes
  deplie: false, // on change son nom ou sa couleur
  depart: null, // famille et numéro de la carte à son ouverture
};

export function afficheFamille() {
  const C = teintes();
  fenetreCreer.style.setProperty('--fc', C.moyen);
  $('cFamNom').textContent =
    atelier.carte.famille === 'perso' ? atelier.carte.famNom : FAMILLES[atelier.carte.famille];
  const autres = !choixFamille.invente && atelier.carte.famille === 'perso' ? parente().length : 0;
  $('cFamNom').hidden = choixFamille.invente || (!!autres && choixFamille.deplie);
  $('cFamModif').hidden = !autres || choixFamille.deplie;
  $('cFamPerso').hidden = !$('cFamNom').hidden;
  noteFamille();
  choixUnique(
    $('cEncres'),
    ENCRES,
    (b, [k, n]) => {
      b.style.setProperty('--c', CartePerso.encre(C, k));
      b.setAttribute('aria-label', n);
      if (k === 'noir' || k === 'fonce') b.style.outline = '1px solid rgba(255,255,255,.3)';
    },
    () => ENCRES.find(e => e[0] === pinceau.encre),
    v => {
      pinceau.encre = v[0];
    },
  );
  if (fenetreCreer.classList.contains('prepare')) return;
  if (atelier.photo) {
    restyle();
    vignettes();
  } else {
    redessinePlanche();
  }
}

export const parente = () =>
  choixFamille.jointe
    ? CARTES.slice(NB_JEU).filter(c => c.groupe === choixFamille.jointe.groupe && c.id !== atelier.carte.id)
    : [];

// familles inventées pour les autres cartes : une pastille chacune, comme les 7 du jeu ; le + en invente une
// nouvelle
export const inventees = () => {
  const l = new Map();
  for (const c of CARTES.slice(NB_JEU)) {
    if (typeof c.groupe === 'string' && c.id !== atelier.carte.id && !l.has(c.groupe)) {
      l.set(c.groupe, { groupe: c.groupe, nom: c.famille, couleur: c.teinte });
    }
  }
  return [...l.values()];
};

export const groupeCarte = () =>
  atelier.carte.famille !== 'perso'
    ? atelier.carte.famille
    : choixFamille.jointe
      ? choixFamille.jointe.groupe
      : clefFamille(atelier.carte.famNom);

export const noteChangement = () => {
  if (choixFamille.jointe) {
    atelier.carte.famChange = parente().some(
      q => q.teinte !== atelier.carte.famCouleur || q.famille !== majusculePhrase(atelier.carte.famNom),
    );
  }
};

// le numéro qui suit dans la famille, tant qu'on n'en a pas choisi un ; une carte déjà enregistrée garde le
// sien dans sa famille
export function proposeNumero() {
  if (atelier.carte.numChoisi) return;
  const g = groupeCarte();
  const l = CARTES.map((_, i) => i)
    .filter(i => groupe(i) === g && CARTES[i].id !== atelier.carte.id)
    .map(i => CARTES[i].num);
  atelier.carte.num =
    choixFamille.depart && choixFamille.depart.groupe === g
      ? choixFamille.depart.num
      : Math.min(99, Math.max(0, ...l) + 1);
  $('cNum').value = atelier.carte.num;
}

// sous le nom et la couleur : ce que ça change pour les autres cartes, ou si le nom est déjà pris
export function noteFamille() {
  const autres = parente().length;
  const pris =
    atelier.carte.famille === 'perso' &&
    inventees().some(
      f => f.groupe === clefFamille(atelier.carte.famNom) && f.groupe !== choixFamille.jointe?.groupe,
    );
  $('cFamNote').classList.toggle('pris', pris && !!choixFamille.jointe);
  $('cFamNote').textContent = pris
    ? choixFamille.jointe
      ? 'Tu as déjà une autre famille avec ce nom.'
      : 'Cette famille existe déjà : ta carte la rejoindra et prendra sa couleur.'
    : autres
      ? `Le nom et la couleur changent aussi pour ${autres > 1 ? `les ${autres} autres cartes` : "l'autre carte"} de la famille.`
      : '';
}

export function proposeFamilles() {
  const l = inventees();
  // famDe : son nom d'origine, si on est en train de le changer
  const connue = l.find(f => f.groupe === (atelier.carte.famDe ?? clefFamille(atelier.carte.famNom)));
  choixFamille.jointe = (atelier.carte.famille === 'perso' && connue) || null;
  choixFamille.invente = atelier.carte.famille === 'perso' && !connue;
  if (!connue) delete atelier.carte.famDe;
  // la famille a pu changer depuis ce brouillon
  if (connue && atelier.carte.id === 'brouillon' && !atelier.carte.famChange) {
    Object.assign(atelier.carte, { famNom: connue.nom, famCouleur: connue.couleur });
  }
  choixFamille.deplie = !!atelier.carte.famChange;
  choixFamille.libre =
    atelier.carte.famNom && !connue
      ? { famNom: atelier.carte.famNom, famCouleur: atelier.carte.famCouleur }
      : {
          famNom: '',
          famCouleur: COULEURS_LIBRES.find(c => !l.some(f => f.couleur === c)) || COULEURS_LIBRES[0],
        };
  choixUnique(
    $('cFams'),
    [0, 1, 2, 3, 4, 5, 6, ...l, 'perso'],
    (b, f) => {
      if (f === 'perso') {
        b.className = 'autre';
        b.setAttribute('aria-label', 'Inventer une famille');
        b.innerHTML =
          '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M7 2v10M2 7h10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
      } else {
        b.style.setProperty(
          '--c',
          (typeof f === 'object' ? CartePerso.nuances(f.couleur) : CartePerso.COULEURS[f]).moyen,
        );
        b.setAttribute('aria-label', typeof f === 'object' ? f.nom : FAMILLES[f]);
      }
    },
    () => (atelier.carte.famille !== 'perso' ? atelier.carte.famille : connue || 'perso'),
    f => {
      if (choixFamille.invente) {
        choixFamille.libre = { famNom: atelier.carte.famNom, famCouleur: atelier.carte.famCouleur };
      }
      choixFamille.invente = f === 'perso';
      choixFamille.jointe = typeof f === 'object' ? f : null;
      choixFamille.deplie = false;
      delete atelier.carte.famChange;
      delete atelier.carte.famDe;
      if (choixFamille.jointe) atelier.carte.famDe = choixFamille.jointe.groupe;
      l.forEach((q, k) =>
        $('cFams').children[7 + k].style.setProperty('--c', CartePerso.nuances(q.couleur).moyen),
      );
      if (typeof f === 'number') {
        atelier.carte.famille = f;
      } else {
        atelier.carte.famille = 'perso';
        Object.assign(
          atelier.carte,
          choixFamille.invente ? choixFamille.libre : { famNom: f.nom, famCouleur: f.couleur },
        );
        $('cFamTxt').value = atelier.carte.famNom;
        proposeCouleurs();
      }
      afficheFamille();
      proposeNumero();
      aChange();
    },
  );
  proposeCouleurs();
}

$('cFamModif').addEventListener('click', () => {
  choixFamille.deplie = true;
  atelier.carte.famDe = choixFamille.jointe.groupe;
  afficheFamille();
});

function proposeCouleurs() {
  const change = c => {
    atelier.carte.famCouleur = c;
    if (choixFamille.jointe) {
      noteChangement();
      $('cFams').querySelector('[aria-checked=true]').style.setProperty('--c', CartePerso.nuances(c).moyen);
    }
    afficheFamille();
    aChange();
  };
  const autre = !COULEURS_LIBRES.includes(atelier.carte.famCouleur);
  choixUnique(
    $('cCouleurs'),
    COULEURS_LIBRES,
    (b, c) => {
      b.style.setProperty('--c', c);
      b.setAttribute('aria-label', 'Couleur ' + c);
    },
    () => atelier.carte.famCouleur,
    change,
  );
  const l = document.createElement('label');
  const i = document.createElement('input');
  l.className = 'libre';
  l.setAttribute('role', 'radio');
  l.setAttribute('aria-checked', autre);
  i.type = 'color';
  i.value = atelier.carte.famCouleur;
  i.setAttribute('aria-label', 'Une autre couleur');
  i.addEventListener('input', () => {
    [...$('cCouleurs').children].forEach(q => q.setAttribute('aria-checked', q === l));
    change(i.value);
  });
  l.append(i);
  $('cCouleurs').append(l);
}

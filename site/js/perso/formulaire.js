// Le formulaire « Crée ta carte » : ouverture, enregistrement, fermeture.

import { CARTES } from '../donnees/cartes.js';
import { $, respire, texteBouton } from '../noyau/dom.js';
import { creeMenu } from '../noyau/menus.js';
import { gardeReglages, reglages } from '../noyau/reglages.js';
import { courante } from '../jeu/navigation.js';
import { fermeFenetre, ouvreFenetre } from '../fenetres/fenetres.js';

import {
  dessineApercu,
  donneesCarte,
  ecriture,
  gardeBrouillon,
  minuteurApercu,
  minuteurBrouillon,
} from './apercu.js';

import {
  atelier,
  carteVierge,
  choixUnique,
  completeCalques,
  fenetreCreer,
  pinceau,
  STYLES,
  TAILLES,
} from './atelier.js';

import { base } from './base.js';
import { compose } from './cadre.js';

import {
  afficheFamille,
  choixFamille,
  groupeCarte,
  inventees,
  parente,
  proposeFamilles,
  proposeNumero,
} from './familles.js';

import { chargeMesCartes, dessineImages, montreNouvelle, redessine } from './mes-cartes.js';
import * as CartePerso from './modele.js';
import { clefFamille, majusculePhrase, majusculesNom } from './noms.js';
import { compression, montreOnglet, oubliePhoto, ouvrePhoto, restyle, vignettes } from './photo.js';
import { afficheArguments, ajusteHauteur } from './textes.js';
import { colle } from '../partage/recue.js';

export async function ouvreFormulaire(id) {
  ouvreFenetre('creerSheet');
  await ecriture;
  oubliePhoto();
  atelier.effaces = null;
  atelier.carte = null;
  fenetreCreer.classList.add('prepare');
  atelier.sansPolice = false;
  const [c] = await Promise.all([
    base.lit(id || 'brouillon').catch(() => null),
    CartePerso.charge().catch(() => {
      atelier.sansPolice = true;
    }),
  ]);
  atelier.carte = c || carteVierge();
  delete atelier.carte.image;
  delete atelier.carte.masque;
  delete atelier.carte.mini;
  atelier.rappel = '';
  completeCalques(atelier.carte.illus);
  choixFamille.jointe = null;
  choixFamille.depart = id ? { groupe: groupeCarte(), num: atelier.carte.num } : null;
  if (atelier.carte.illus.photo) {
    try {
      atelier.photo = { photo: await ouvrePhoto(atelier.carte.illus.photo) };
    } catch (e) {
      atelier.carte.illus.photo = null;
    }
  }
  $('creerTitle').textContent = id ? 'Modifier ta carte' : 'Crée ta carte';
  atelier.carte.nom = majusculesNom(atelier.carte.nom);
  atelier.carte.famNom = majusculePhrase(atelier.carte.famNom);
  $('cNom').value = atelier.carte.nom;
  $('cNum').value = atelier.carte.num;
  $('cIdee').value = atelier.carte.idee;
  $('cFamTxt').value = atelier.carte.famNom;
  choixUnique(
    $('cTailles'),
    TAILLES,
    (b, t) => {
      b.className = 'outil';
      b.setAttribute('aria-label', { 6: 'Fin', 13: 'Moyen', 28: 'Épais' }[t]);
      const i = document.createElement('i');
      i.style.width = i.style.height = 4 + t * 0.5 + 'px';
      b.append(i);
    },
    () => pinceau.taille,
    t => {
      pinceau.taille = t;
    },
  );
  choixUnique(
    $('cStyles'),
    STYLES,
    (b, [, n]) => {
      b.append(document.createElement('canvas'), n);
    },
    () => STYLES.find(s => s[0] === atelier.carte.illus.style),
    s => {
      atelier.carte.illus.style = s[0];
      restyle();
    },
  );
  proposeFamilles();
  $('cFamTxt').value = atelier.carte.famNom;
  proposeNumero();
  afficheFamille();
  afficheArguments();
  ajusteHauteur($('cIdee'));
  atelier.enGeste = false;
  montreOnglet(atelier.carte.illus.mode);
  // le texte donne la forme du cadre, avant de calculer le style de la photo
  atelier.hauteur = CartePerso.rendre(
    { ...donneesCarte(true), illus: null },
    { image: $('cApercu') },
  ).hauteur;
  if (atelier.photo) {
    restyle();
    vignettes();
  } else {
    compose();
    dessineApercu(false);
  }
  fenetreCreer.classList.remove('prepare');
}

$('cForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!atelier.carte) return;
  const manque = !atelier.carte.nom.trim()
    ? ['cNom', 'Il manque le nom de ton personnage.']
    : !atelier.carte.idee.trim()
      ? ['cIdee', 'Il manque ce que pense ton personnage.']
      : atelier.carte.famille === 'perso' && !atelier.carte.famNom.trim()
        ? ['cFamTxt', 'Il manque le nom de la famille.']
        : choixFamille.jointe &&
            inventees().some(
              f => f.groupe !== choixFamille.jointe.groupe && f.groupe === clefFamille(atelier.carte.famNom),
            )
          ? ['cFamTxt', 'Tu as déjà une autre famille avec ce nom.']
          : !atelier.carte.args.some(a => a.trim())
            ? ['cArgs', 'Il faut au moins un argument.']
            : null;
  if (manque) {
    (manque[0] === 'cArgs' ? $('cArgs').querySelector('textarea') : $(manque[0])).focus();
    $('cAlerte').textContent = atelier.rappel = manque[1];
    return;
  }
  clearTimeout(minuteurApercu);
  clearTimeout(minuteurBrouillon);
  $('cSauve').disabled = true;
  texteBouton('cSauve', 'Enregistrement…', true);
  await respire(); // le message s'affiche avant le calcul en pleine qualité
  await compression;
  const nouvelle = atelier.carte.id === 'brouillon';
  try {
    const id = nouvelle ? 'c' + Date.now().toString(36) : atelier.carte.id;
    const meme =
      atelier.carte.famille === 'perso' &&
      choixFamille.invente &&
      inventees().find(f => f.groupe === clefFamille(atelier.carte.famNom));
    // nom d'une famille qui existe déjà : mêmes lettres, même couleur
    if (meme) Object.assign(atelier.carte, { famNom: meme.nom, famCouleur: meme.couleur });
    const { numChoisi, famChange, famDe, ...c } = atelier.carte;
    const l = [
      await dessineImages(
        {
          ...c,
          nom: majusculesNom(atelier.carte.nom),
          idee: atelier.carte.idee.trim(),
          famNom: majusculePhrase(atelier.carte.famNom),
          args: atelier.carte.args.filter(a => a.trim()),
          id,
        },
        donneesCarte(false, true),
      ),
    ];
    // nouveau nom ou nouvelle couleur : toute la famille suit
    if (famChange) {
      for (const q of parente()) {
        texteBouton('cSauve', `Famille : ${l.length} / ${parente().length}`, true);
        await respire();
        const { image, masque, mini, ...d } = await base.lit(q.id);
        l.push(
          await redessine({
            ...d,
            famNom: majusculePhrase(atelier.carte.famNom),
            famCouleur: atelier.carte.famCouleur,
          }),
        );
      }
    }
    await base.ecrit(...l);
    // l'ancien nom n'existe plus
    if (famChange) {
      reglages.masquees = reglages.masquees.filter(g => g !== choixFamille.jointe.groupe);
      gardeReglages();
    }
    if (nouvelle) await base.efface('brouillon');
    atelier.carte = null;
    oubliePhoto();
    await chargeMesCartes();
    fermeFenetre();
    montreNouvelle(id, nouvelle && 'Ta carte est prête !');
  } catch (err) {
    $('cAlerte').textContent =
      "La carte n'a pas pu être enregistrée : la mémoire du navigateur est pleine ou bloquée (navigation privée).";
  }
  $('cSauve').disabled = false;
  texteBouton('cSauve', 'Enregistrer ma carte');
});

$('modifBtn').addEventListener('click', () => {
  const id = CARTES[courante].id;
  fermeFenetre();
  ouvreFormulaire(id);
});

$('creerBtn').addEventListener('click', () => {
  fermeFenetre();
  ouvreFormulaire();
});

creeMenu([$('plusBtn')], $('plusMenu'));
$('menuCree').addEventListener('click', () => ouvreFormulaire());
$('menuColle').addEventListener('click', colle);

$('cVue').addEventListener('click', () => {
  if ($('cVue').classList.toggle('grand')) setTimeout(() => atelier.carte && dessineApercu(false), 40);
});

export function quitteFormulaire() {
  if (fenetreCreer.contains(document.activeElement)) document.activeElement.blur();
  $('cVue').classList.remove('grand');
  if (!atelier.carte) return;
  clearTimeout(minuteurBrouillon);
  gardeBrouillon();
}

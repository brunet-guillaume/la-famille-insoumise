// Le formulaire « Crée ta carte » : ouverture, enregistrement, fermeture.

import { CARTES } from '../donnees/cartes.js';
import { $, respire, texteBouton } from '../noyau/dom.js';
import { creeMenu } from '../noyau/menus.js';
import { gardeReglages, reglages } from '../noyau/reglages.js';
import { alerte } from '../jeu/bandeau.js';
import { courante } from '../jeu/navigation.js';
import { fermeFenetre, ouvreFenetre } from '../fenetres/fenetres.js';

import { dessineApercu, donneesCarte, ecriture, gardeBrouillon, minuteurBrouillon } from './apercu.js';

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
import { etatCarte } from './changements.js';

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

let ouverture = 0; // change à chaque ouverture ou fermeture : arrête une ouverture encore en cours

export async function ouvreFormulaire(id) {
  ouvreFenetre('creerSheet');
  const demande = ++ouverture;
  await ecriture;
  if (demande !== ouverture) return;
  oubliePhoto();
  atelier.effaces = null;
  atelier.carte = null;
  fenetreCreer.classList.add('prepare');
  atelier.sansPolice = false;
  let c;
  try {
    [c] = await Promise.all([
      base.lit(id || 'brouillon'),
      CartePerso.charge().catch(() => {
        atelier.sansPolice = true;
      }),
    ]);
    if (id && !c) throw new Error('carte introuvable');
  } catch (e) {
    // surtout pas de formulaire vide : il remplacerait le brouillon
    if (demande !== ouverture) return;
    fermeFenetre();
    return alerte('Création impossible', "Tes cartes ne peuvent pas être lues. Ferme l'app, puis rouvre-la.");
  }
  if (demande !== ouverture) return;
  atelier.carte = c || carteVierge();
  delete atelier.carte.image;
  delete atelier.carte.masque;
  delete atelier.carte.mini;
  atelier.rappel = '';
  completeCalques(atelier.carte.illus);
  choixFamille.jointe = null;
  choixFamille.depart = id ? { groupe: groupeCarte(), num: atelier.carte.num } : null;
  if (atelier.carte.illus.photo) {
    const photo = await ouvrePhoto(atelier.carte.illus.photo).catch(() => null);
    if (demande !== ouverture) return;
    if (photo) atelier.photo = { photo };
    else atelier.carte.illus.photo = null;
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
  if (id) atelier.depart = etatCarte();
  fenetreCreer.classList.remove('prepare');
}

// renvoie le champ à remplir et le message, ou null si tout est là
function ceQuiManque() {
  const { carte } = atelier;
  const { jointe } = choixFamille;
  if (!carte.nom.trim()) return [$('cNom'), 'Il manque le nom de ton personnage.'];
  if (!carte.idee.trim()) return [$('cIdee'), 'Il manque ce que pense ton personnage.'];
  if (carte.famille === 'perso' && !carte.famNom.trim()) {
    return [$('cFamTxt'), 'Il manque le nom de la famille.'];
  }
  if (jointe && inventees().some(f => f.groupe !== jointe.groupe && f.groupe === clefFamille(carte.famNom))) {
    return [$('cFamTxt'), 'Tu as déjà une autre famille avec ce nom.'];
  }
  if (!carte.args.some(a => a.trim())) {
    return [$('cArgs').querySelector('textarea'), 'Il faut au moins un argument.'];
  }
  return null;
}

$('cForm').addEventListener('submit', e => {
  e.preventDefault();
  if (!atelier.carte || atelier.enregistrement) return;
  const manque = ceQuiManque();
  if (manque) {
    manque[0].focus();
    $('cAlerte').textContent = atelier.rappel = manque[1];
    return;
  }
  atelier.enregistrement = enregistreCarte();
});

// pendant l'enregistrement, la fenêtre ne répond plus et reste ouverte (voir fermeFenetre) : rien ne doit
// changer avant la fin
async function enregistreCarte() {
  const nouvelle = atelier.carte.id === 'brouillon';
  const id = nouvelle ? 'c' + Date.now().toString(36) : atelier.carte.id;
  let probleme = '';
  atelier.rappel = '';
  fenetreCreer.inert = true;
  texteBouton('cSauve', 'Enregistrement…', true);
  try {
    await respire(); // le message s'affiche avant le calcul en pleine qualité
    await compression;
    probleme = atelier.rappel; // la photo n'a pas pu être gardée
    if (!probleme) {
      await ecritCarte(id);
      await ecriture;
      if (nouvelle) await base.efface('brouillon').catch(() => {});
      await chargeMesCartes();
    }
  } catch (e) {
    probleme =
      "La carte n'a pas pu être enregistrée : la mémoire du navigateur est pleine ou bloquée (navigation privée).";
  }
  atelier.enregistrement = null;
  fenetreCreer.inert = false;
  texteBouton('cSauve', 'Enregistrer ma carte');
  if (probleme) {
    $('cAlerte').textContent = atelier.rappel = probleme;
    return;
  }
  atelier.carte = null;
  oubliePhoto();
  fermeFenetre();
  montreNouvelle(id, nouvelle && 'Ta carte est prête !');
}

async function ecritCarte(id) {
  const meme =
    atelier.carte.famille === 'perso' &&
    choixFamille.invente &&
    inventees().find(f => f.groupe === clefFamille(atelier.carte.famNom));
  // nom d'une famille qui existe déjà : mêmes lettres, même couleur
  if (meme) Object.assign(atelier.carte, { famNom: meme.nom, famCouleur: meme.couleur });
  const { numChoisi, famChange, famDe, ...c } = atelier.carte;
  const famNom = majusculePhrase(c.famNom);
  const cartes = [
    await dessineImages(
      {
        ...c,
        nom: majusculesNom(c.nom),
        idee: c.idee.trim(),
        famNom,
        args: c.args.filter(a => a.trim()),
        id,
      },
      donneesCarte(false, true),
    ),
  ];
  // nouveau nom ou nouvelle couleur : toute la famille suit
  const autres = famChange ? parente() : [];
  for (const q of autres) {
    texteBouton('cSauve', `Famille : ${cartes.length} / ${autres.length}`, true);
    await respire();
    const { image, masque, mini, ...d } = await base.lit(q.id);
    cartes.push(await redessine({ ...d, famNom, famCouleur: c.famCouleur }));
  }
  await base.ecrit(...cartes);
  if (!famChange) return;
  // l'ancien nom n'existe plus
  reglages.masquees = reglages.masquees.filter(g => g !== choixFamille.jointe.groupe);
  gardeReglages();
}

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
  ouverture++;
  atelier.depart = null;
  $('cVue').classList.remove('grand');
  if (!atelier.carte) return;
  clearTimeout(minuteurBrouillon);
  gardeBrouillon();
}

// Point d'entrée de l'app. Chaque fichier importé installe ce qui le concerne (boutons, gestes, fenêtres) ;
// ici, on ne fait que lancer les choses dans l'ordre. Le plan des fichiers est dans le README.

import { premiereDisposition } from './noyau/disposition.js';
import { afficheCollection } from './jeu/collection.js';
import { rangeMain } from './jeu/eventail.js';
import { affichePremiereCarte } from './jeu/navigation.js';
import { prepareReflet } from './jeu/reflet-du-jour.js';
import { boucle } from './rendu/boucle.js';
import { dessineTranche } from './rendu/tranche.js';
import { reprendCapteur } from './gestes/capteur.js';
import { appliqueReglages } from './fenetres/reglages.js';
import { proposeGuide } from './accueil/guide.js';
import { chargeMesCartes } from './perso/mes-cartes.js';
import { recoit } from './partage/recue.js';
import './accueil/installation.js';
import './accueil/astuces.js';
import './noyau/touches.js'; // en dernier : voir le commentaire dans ce fichier

dessineTranche();
appliqueReglages();
rangeMain();
affichePremiereCarte();
afficheCollection();
premiereDisposition();
document.body.classList.remove('demarre');

chargeMesCartes().then(() => recoit(location.hash)); // les cartes perso, puis celle d'un lien reçu
reprendCapteur();
prepareReflet();
proposeGuide();
requestAnimationFrame(boucle);
